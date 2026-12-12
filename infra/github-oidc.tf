# ---------------------------------------------------------------------------
# GITHUB ACTIONS -> AWS LOGIN WITHOUT ACCESS KEYS (OIDC)
#
#   1. The OIDC provider tells AWS: "trust identity tokens signed by GitHub".
#   2. The IAM role is what the pipeline becomes. Its trust policy says WHO may
#      become it: only workflow runs from this repo's main branch.
#   3. The role may do one thing in AWS: describe the cluster (needed by
#      `aws eks update-kubeconfig`). What it may do INSIDE Kubernetes is set by
#      the access entry in main.tf.
# ---------------------------------------------------------------------------

# GitHub now puts the numeric owner and repo IDs into the token's "sub" claim, e.g.
#   repo:phanimaruthi@169228284/sudoko-game@1492310676:ref:refs/heads/main
# The IDs never change, so a deleted-and-recreated repo with the same name can't take over this role.
locals {
  github_owner = split("/", var.github_repo)[0]
  github_name  = split("/", var.github_repo)[1]
  github_sub   = "repo:${local.github_owner}@${var.github_owner_id}/${local.github_name}@${var.github_repo_id}:ref:refs/heads/main"
}

resource "aws_iam_openid_connect_provider" "github" {
  url            = "https://token.actions.githubusercontent.com"
  client_id_list = ["sts.amazonaws.com"]
}

data "aws_iam_policy_document" "github_trust" {
  statement {
    actions = ["sts:AssumeRoleWithWebIdentity"]

    principals {
      type        = "Federated"
      identifiers = [aws_iam_openid_connect_provider.github.arn]
    }

    # The token must be meant for AWS...
    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:aud"
      values   = ["sts.amazonaws.com"]
    }

    # ...and must come from THIS repo, running on the main branch. Anything else is refused.
    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:sub"
      values   = [local.github_sub]
    }
  }
}

resource "aws_iam_role" "github_actions" {
  name               = "github-actions-deploy"
  assume_role_policy = data.aws_iam_policy_document.github_trust.json
}

# The only AWS permission the pipeline gets: read this one cluster's connection details.
resource "aws_iam_role_policy" "github_describe_cluster" {
  name = "describe-eks-cluster"
  role = aws_iam_role.github_actions.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["eks:DescribeCluster"]
      Resource = module.eks.cluster_arn
    }]
  })
}
