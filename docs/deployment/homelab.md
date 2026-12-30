# Proxmox homelab deployment

## Scope

The first deployment target is the existing chart-engine Phase 0 prototype. This is not a production chartplotter deployment and does not change the Phase 0 feasibility gate.

GitHub-hosted runners build and publish one immutable GHCR image for both linux/amd64 and linux/arm64. On pushes to main, the existing self-hosted runner in the Proxmox runner VM connects to the separate Debian deployment VM over SSH and deploys the image with Docker Compose.

The runner does not need access to the deployment VM's Docker socket. It only needs SSH access and permission to update the deployment directory and invoke the deployment script.

## Network and reverse proxy

The Compose service does not publish a host port. It joins an existing Docker network used by the VM's internal reverse proxy. Before the first deployment, create or identify that network and configure AZIMUTE_PROXY_NETWORK in /opt/azimute-one/.env:

```dotenv
AZIMUTE_PROXY_NETWORK=azimute-proxy
AZIMUTE_IMAGE_TAG=
```

The reverse proxy must also be attached to that network and route the desired hostname/path to azimute-one-chart-engine:8080. The network name above is a default, not an assumption about the network already present on the host.

## GitHub configuration

Create a GitHub Environment named homelab. Configure these environment secrets:

- HOMELAB_SSH_HOST: DNS name or IP of the Debian deployment VM.
- HOMELAB_SSH_USER: dedicated deployment account.
- HOMELAB_SSH_PRIVATE_KEY: private key used by the runner.
- HOMELAB_SSH_KNOWN_HOSTS: pre-verified known_hosts entry for the deployment VM.
- HOMELAB_SSH_PORT: optional; defaults to 22.

Configure this environment variable:

- HOMELAB_DEPLOY_PATH: optional; defaults to /opt/azimute-one.

The self-hosted runner must have labels self-hosted, linux and x64. The deployment account needs write access to the deployment directory and permission to run Docker Compose. Do not give the runner a remote Docker socket.

The deployment VM must have Docker Engine and the Compose plugin installed. The GHCR image is intended to be public, so no registry credential is required for pulling it.

## Deployment and rollback

The workflow builds and publishes the commit-SHA image, transfers the Compose and deployment scripts, then runs deploy.sh with the commit SHA remotely. The script records the previous image tag, pulls the new image, recreates the service and checks its HTTP health endpoint. If the check fails, it restores the previous tag and attempts to bring the previous service back.

A manual rollback can be performed on the deployment VM with:

```bash
AZIMUTE_DEPLOY_PATH=/opt/azimute-one /opt/azimute-one/scripts/rollback.sh
```

Persistent application data is deliberately not introduced by this prototype deployment. When chart storage and user data become real runtime requirements, they must be mounted under /var/lib/azimute-one and kept separate from image releases.

## Triggering

- Pull requests: build the image for both architectures without publishing or deploying.
- Push to main: build, publish and deploy automatically.

## Safety and scope boundaries

This deployment does not make the experimental S-57/CM93 renderer or any contextual OpenWaters data suitable for navigation. Existing chart-source boundaries and not-for-navigation restrictions remain in force.
