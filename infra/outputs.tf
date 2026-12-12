output "cluster_name" {
  value = module.eks.cluster_name
}

output "github_actions_role_arn" {
  description = "Put this in GitHub: Settings > Secrets and variables > Actions > Variables > AWS_ROLE_ARN"
  value       = aws_iam_role.github_actions.arn
}

output "configure_kubectl" {
  description = "Run this to point kubectl at the new cluster"
  value       = "aws eks update-kubeconfig --name ${module.eks.cluster_name} --region ${var.region}"
}
