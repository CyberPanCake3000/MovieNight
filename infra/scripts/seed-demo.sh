#!/usr/bin/env bash
set -euo pipefail

region=eu-north-1
output() {
  aws cloudformation describe-stacks --region "$region" --stack-name MovieNight \
    --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" --output text
}

cluster=$(output ClusterName)
network="awsvpcConfiguration={subnets=[$(output TaskSubnets)],securityGroups=[$(output TaskSecurityGroup)],assignPublicIp=ENABLED}"

task=$(aws ecs run-task --region "$region" --cluster "$cluster" \
  --task-definition "$(output TaskDefinitionArn)" --launch-type FARGATE \
  --network-configuration "$network" \
  --overrides '{"containerOverrides":[{"name":"api","command":["node","dist/db/seed.js"]}]}' \
  --query 'tasks[0].taskArn' --output text)

echo "Seeding demo data..."
aws ecs wait tasks-stopped --region "$region" --cluster "$cluster" --tasks "$task"
code=$(aws ecs describe-tasks --region "$region" --cluster "$cluster" --tasks "$task" \
  --query 'tasks[0].containers[0].exitCode' --output text)
if [ "$code" != 0 ]; then
  echo "Seeding failed (exit code $code). See the API log group in CloudWatch." >&2
  exit 1
fi
echo "Demo data is ready."
