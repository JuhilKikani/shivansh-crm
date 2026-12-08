# CRM role permissions

| Capability | Admin | Sales manager | Sales executive |
| --- | --- | --- | --- |
| Customers, leads, conversations and follow-ups | Workspace records, archive and assign | Workspace records, archive and assign | Own assigned records, archive and self-assign on creation |
| Conversation and customer history | Workspace scope | Workspace scope | Parent assignment scope |
| Products, categories and catalogues | Read, manage and attach files | Read | Read |
| Team directory | Read | Read | No team directory access |
| Staff provisioning, role changes and deactivation | Manage, with last-active-admin protection | Restricted | Restricted |
| Knowledge base | Draft, approve, activate and archive | Approved and active | Approved and active |
| Training examples, workspace preferences and administrative audit | Manage or inspect as applicable | Restricted | Restricted |
| Notifications | Own | Own | Own |
| Dashboard | Workspace | Workspace | Own assignment scope |
| Private assets | Manage and read through parent access | Read through parent access | Read through parent access |

The session fixes the workspace from server configuration and the Firebase UID from the verified cookie. Transactions recheck active membership and role for mutations. Archived records remain accessible within their usual scope. Membership for an existing verified Firebase Auth user can be provisioned in-app. Role or unit reassignment should include linked records when the new owner needs access to all related data.
