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

variable "node_instance_type" {
  description = "EC2 size of the worker node. t3.small allows 11 pods per node; t2/t3.micro only 4, which the EKS system pods already use up."
  type        = string
  default     = "t3.small"
}
