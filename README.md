# n8n-nodes-navo

n8n community nodes for [Navo24](https://navo24.com): track ocean containers, search sailing schedules, get freight rate quotes, and start workflows when a tracked shipment changes.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/sustainable-use-license/) workflow automation platform.

- [Installation](#installation)
- [Operations](#operations)
- [Credentials](#credentials)
- [Compatibility](#compatibility)
- [Resources](#resources)

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n community nodes documentation and install `n8n-nodes-navo`.

## Operations

**Navo24** (action node)

| Resource | Operation | What it does |
| --- | --- | --- |
| Container | Track | Start tracking a container number, bill of lading or booking number |
| Container | Get | Status, route, ETA, vessel and events of a tracked container |
| Schedule | Search | Upcoming sailings between two ports (UN/LOCODE), with carrier and date filters |
| Rate | Get Quote | Freight rate quotes for a lane: sea, air, road or rail |

The node can also be used as a tool by the n8n AI Agent.

**Navo24 Trigger**

Starts the workflow when a tracked shipment changes. Pick one or more events, for example **Shipment Updated**, **ETA Changed** or **Container Delivered**. When the workflow is activated, the node registers a webhook in your Navo24 account; when it is deactivated, the webhook is removed. Every delivery is checked against its HMAC signature before the workflow runs.

A Navo24 account has a limited number of active webhooks (three by default). Each active workflow with a Navo24 Trigger uses one.

## Credentials

Create a **Navo24 API** credential and paste your API key. The key starts with `tmcp_`. In your Navo24 account open **Settings → Access → API** and press **Request a key**: keys are issued by our team. When the key is ready, **Copy key** copies it; **Copy key**, **Rotate & copy** and **Revoke** are available to the account admin. Rate quotes need a plan that includes freight rates.

The three URL fields point at the production API. Leave them as they are unless you test against another environment.

| Field | Default host | Used for |
| --- | --- | --- |
| Tracking API URL | `api.navo24.com` | Container tracking and webhooks |
| Rates API URL | `api.navo24.com` | Freight rate quotes |
| Schedules API URL | `api.schedulesmcp.com` | Sailing schedules |

`api.schedulesmcp.com` belongs to Navo24. Sailing schedules run as a separate Navo24 service, SchedulesMCP, which keeps its own domain. The same Navo24 API key works on both hosts. See the [Navo24 API authentication guide](https://navo24.com/developers/guides/authentication/), which lists this host.

## Compatibility

Built and tested with n8n 2.x (`n8n-workflow` 3.x, `@n8n/node-cli` 1.4).

## Resources

- [Connect Navo24 to n8n](https://navo24.com/developers/guides/connect-n8n/)
- [Navo24 API authentication](https://navo24.com/developers/guides/authentication/)
- [Navo24 webhooks](https://navo24.com/developers/guides/webhooks/)
- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)

## Example workflows

Import a file from [`examples/`](examples/) with **Workflow → Import from File**, then pick your Navo24 credential in each Navo24 node:

- `track-and-check.json`: track a container, read it back, and see the error item for an unknown number.
- `eta-changed-alert.json`: on an ETA change, read the container and build an alert text for Slack, Teams or email.

## Development

```bash
npm install
npm run lint
npm run build
npm test        # needs Bun
NAVO_API_KEY=tmcp_... NAVO_TRACKING_URL=https://<tracking-api-host>/v1 NAVO_TEST_CONTAINER=<container-number> npm run test:live   # live check; skipped unless all three variables are set
npm run dev     # starts n8n on http://localhost:5678 with these nodes
```

## Checks that check the checks

Every pull request runs `node .github/checks/checks.mjs change`: no new untyped code, no temporary code without an `expires:` date, no dead path in a document. Run it before you push. How to pass, and how to add a planted bug: `.github/checks/README.md`.
