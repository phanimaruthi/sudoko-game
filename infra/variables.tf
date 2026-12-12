variable "region" {
  description = "AWS region to build in"
  type        = string
  default     = "eu-west-1"
}

variable "cluster_name" {
  description = "Name of the EKS cluster (also used to name the VPC)"
  type        = string
  default     = "sudoku"
}

variable "kubernetes_version" {
  description = "Kubernetes version for the EKS control plane"
  type        = string
  default     = "1.35"
}

variable "github_repo" {
  description = "GitHub repo (owner/name) that is allowed to deploy through OIDC"
  type        = string
  default     = "phanimaruthi/sudoko-game"
}

variable "github_owner_id" {
  description = "Numeric ID of the GitHub account that owns the repo (GitHub puts it in the OIDC subject)"
  type        = string
  default     = "169228284"
}

variable "github_repo_id" {
  description = "Numeric ID of the GitHub repo (GitHub puts it in the OIDC subject)"
  type        = string
  default     = "1492310676"
}

variable "node_instance_type" {
  description = "EC2 size of the worker node. t3.small allows 11 pods per node; t2/t3.micro only 4, which the EKS system pods already use up."
  type        = string
  default     = "t3.small"
}
