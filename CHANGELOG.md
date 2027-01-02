# Changelog

## 0.1.3

- Navo24 Trigger: a webhook call whose signature has non-ASCII letters is refused. Before, such a call made the node throw an error.

## 0.1.2

- README and the Schedules API URL field explain that `api.schedulesmcp.com` belongs to Navo24 and why it is a separate host. No change to how the nodes work.

## 0.1.1

- README: API keys are requested in Settings → Access → API and issued by our team. No change to the nodes.

## 0.1.0

- Navo24 node: track a container, get a container, search schedules, get a rate quote.
- Navo24 Trigger: shipment events through a signed webhook that the node registers and removes itself.
