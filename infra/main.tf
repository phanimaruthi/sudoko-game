terraform {
  required_version = ">= 1.5"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

provider "aws" {
  region = var.region
}

# Look up which availability zones (AZs) exist in the region.
# EKS needs subnets in at least 2 AZs.
data "aws_availability_zones" "available" {
  state = "available"
}

locals {
  azs = slice(data.aws_availability_zones.available.names, 0, 2)
}

# ---------------------------------------------------------------------------
# 1. NETWORK (VPC)
#    Practice setup: public subnets only, and NO NAT gateway.
#    A NAT gateway costs ~$0.05/hour; public subnets let the node pull images
#    from Docker Hub directly. Real production setups use private subnets + NAT.
# ---------------------------------------------------------------------------
module "vpc" {
  source  = "terraform-aws-modules/vpc/aws"
  version = "~> 6.0"

  name = var.cluster_name
  cidr = "10.0.0.0/16"
  azs  = local.azs

  public_subnets          = [for i, az in local.azs : cidrsubnet("10.0.0.0/16", 8, i)]
  map_public_ip_on_launch = true # the worker node gets a public IP so it can reach Docker Hub
  enable_nat_gateway      = false

  # This tag is how Kubernetes finds the subnets in which to create an internet-facing
  # load balancer. Without it your Service stays <pending> forever.
  public_subnet_tags = {
    "kubernetes.io/role/elb" = 1
  }
}

# ---------------------------------------------------------------------------
# 2. EKS CLUSTER (AWS runs the control plane) + ONE worker node
# ---------------------------------------------------------------------------
module "eks" {
  source  = "terraform-aws-modules/eks/aws"
  version = "~> 21.0"

  name               = var.cluster_name
  kubernetes_version = var.kubernetes_version

  vpc_id     = module.vpc.vpc_id
  subnet_ids = module.vpc.public_subnets

  # Let kubectl on your laptop reach the cluster, and make YOU its admin.
  endpoint_public_access                   = true
  enable_cluster_creator_admin_permissions = true

  # Let the GitHub Actions role use kubectl, but only in the "default" namespace
  # and only with the "Edit" level (create/update Deployments and Services).
  access_entries = {
    github_actions = {
      principal_arn = aws_iam_role.github_actions.arn
      policy_associations = {
        edit = {
          policy_arn = "arn:aws:eks::aws:cluster-access-policy/AmazonEKSEditPolicy"
          access_scope = {
            type       = "namespace"
            namespaces = ["default"]
          }
        }
      }
    }
  }

  # Cost savers for practice: no KMS key, no CloudWatch log group
  create_kms_key              = false
  encryption_config           = null # null (not {}) is what switches off secret encryption in this module
  enabled_log_types           = []
  create_cloudwatch_log_group = false

  # The cluster's built-in components
  addons = {
    coredns    = {}
    kube-proxy = {}
    vpc-cni = {
      before_compute = true # networking must exist before the node starts
    }
  }

  eks_managed_node_groups = {
    workers = {
      ami_type       = "AL2023_x86_64_STANDARD"
      instance_types = [var.node_instance_type]
      min_size       = 1
      max_size       = 1
      desired_size   = 1
    }
  }
}
