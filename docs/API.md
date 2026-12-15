# API reference

Base address: `https://medifind-devops.vercel.app`. A ready-made Postman collection is in
[`src/backend/MediFind_Backend_API.postman_collection.json`](../src/backend/MediFind_Backend_API.postman_collection.json).

## Conventions

* Requests and answers are JSON; file uploads use `multipart/form-data`.
* Sign in, then send the token with every request: `Authorization: Bearer <token>`.
* Every answer has the same shape:

```json
{ "success": true, "message": "...", "data": { }, "timestamp": "2026-12-15T08:59:23.288Z" }
```

```json
{ "success": false, "message": "Invalid credentials", "error": "Invalid credentials", "errors": null, "timestamp": "..." }
```

| Status | Meaning |
|---|---|
| 400 | A value is missing or wrong |
| 401 | Not signed in, or the token has expired |
| 403 | Signed in, but the role is not allowed |
| 404 | Not found |
| 429 | Too many requests |
| 503 | A service this server has no key for, such as payments |

### Example

```bash
curl -X POST https://medifind-devops.vercel.app/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"<email>","password":"<password>"}'
# data: userId, token, refreshToken, expiresIn, email, fullName, role

curl https://medifind-devops.vercel.app/api/admin/stats -H "Authorization: Bearer <token>"
# data: totalUsers, totalEmergencies, activeEmergencies, onlineResponders,
#       verifiedResponders, availableResponders, pendingResponders
```

## Service

| Method and path | Purpose | Reachable from |
|---|---|---|
| `GET /health` | Status, version and commit | Everywhere |
| `GET /ready` | Whether the database answers; used by the readiness probe | Inside the cluster |
| `GET /metrics` | Prometheus metrics | Inside the cluster |

## Sign-in: `/api/auth`, `/api/password`

| Method and path | Purpose | Who |
|---|---|---|
| `POST /api/auth/register` | Create an account | Anyone |
| `POST /api/auth/login` | Sign in; repeated failures lock the sign-in for a while | Anyone |
| `POST /api/auth/refresh-token` | New token from a refresh token | Anyone |
| `POST /api/auth/logout` | Sign out | Anyone |
| `POST /api/auth/verify-email`, `/resend-verification` | Confirm an e-mail address with a code | Anyone |
| `POST /api/auth/forgot-password`, `/reset-password` | Reset a forgotten password | Anyone |
| `POST /api/auth/upload-document` | Upload a responder's licence document | Anyone |
| `GET /api/auth/me` | The signed-in account | Signed in |
| `PUT /api/auth/fcm-token` | Register a phone for push notifications | Signed in |
| `POST /api/password/change-password` | Change the password | Signed in |

## Administration: `/api/admin`

All of these need the role `ADMIN`, except `client-settings`, which the apps read before sign-in.

| Method and path | Purpose |
|---|---|
| `GET /client-settings` | Public platform settings |
| `GET /stats` | Dashboard figures |
| `GET /health` | State of the API, database, notifications and live connections |
| `GET /analytics/emergencies` | Emergencies per day and type |
| `GET /users`, `GET /users/:id` | All accounts; one account |
| `PATCH /users/:id/deactivate`, `/activate` | Block or restore an account |
| `PATCH /users/:id/subscription` | Change a plan |
| `DELETE /users/:id` | Delete an account |
| `GET /responders/pending`, `/online`, `/verified` | Responders by state |
| `POST /responders/:id/verify` | Decide on an application: `{ "action": "VERIFY" or "REJECT", "reason": "..." }` |
| `GET /subscriptions`, `/subscriptions/all` | Revenue and plans |
| `GET /logs` | Audit log |
| `GET /calls` | Call records |
| `GET /notifications` | Messages that were sent |
| `GET /platform-settings`, `PUT /platform-settings` | Read and save the settings |
| `POST /test-email`, `/test-smtp` | Check the e-mail settings |
| `POST /generate-draft` | Draft a message |
| `GET /my-ip` | Own address, for the IP allow-list |

## Emergencies: `/api/emergencies`, `/api/tracking`

| Method and path | Purpose | Who |
|---|---|---|
| `POST /api/emergencies` | Raise an SOS | Patient |
| `GET /api/emergencies` | Active emergencies | Responder, admin |
| `GET /api/emergencies/history` | Past emergencies | Patient, caregiver |
| `GET /api/emergencies/:id` | One emergency | Signed in |
| `PATCH /api/emergencies/:id/status` | Change its state | Responder, admin |
| `POST /api/emergencies/:id/cancel` | Cancel it | Patient |
| `POST /api/emergencies/classify` | Suggest a type from a description | Patient |
| `POST /api/emergencies/:id/quick-replies` | Suggested replies | Patient |
| `POST /api/tracking` | Send a responder's position | Responder |
| `GET /api/tracking/:emergencyId`, `/latest` | Route so far; last position | Signed in |

## Responders: `/api/responders`

| Method and path | Purpose | Who |
|---|---|---|
| `POST /location`, `PATCH /availability` | Own position; on or off duty | Responder |
| `GET /emergencies` | Requests offered to this responder | Responder |
| `POST /emergencies/:emergencyId/accept`, `/reject`, `/resolve`, `/cancel` | Answer and finish a request | Responder |
| `GET /history` | Own past emergencies | Responder |
| `GET /nearby` | Responders near a position | Responder, admin |
| `POST /:responderId/rate` | Rate a responder | Patient |

## People and records

| Method and path | Purpose | Who |
|---|---|---|
| `GET /api/users/profile`, `PUT /api/users/profile` | Own profile | Signed in |
| `POST /api/users/profile/image` | Own picture | Signed in |
| `PATCH /api/users/upgrade` | Change own plan; paid plans need a completed payment | Signed in |
| `DELETE /api/users/me` | Delete own account | Signed in |
| `GET /api/medical-profile`, `PUT /api/medical-profile` | Own medical profile | Signed in |
| `POST /api/medical-profile/emergency-contacts`, `DELETE .../:phone` | Emergency contacts | Signed in |
| `POST /api/caregivers/link`, `GET /api/caregivers` | Link a caregiver; list links | Patient, caregiver |
| `GET /api/caregivers/invitations`, `POST .../:targetId/respond` | Open invitations; accept or decline | Patient, caregiver |
| `DELETE /api/caregivers/:caregiverId` | Remove a caregiver | Patient |
| `POST /api/reports/profile`, `GET /api/reports/profile` | Medical reports on the profile | Patient |
| `POST /api/reports/:emergencyId`, `GET /api/reports/:emergencyId` | Reports of an emergency | Patient; signed in |
| `GET /api/files/reports/:filename` | Download a report | Signed in |

## Messages and payments

| Method and path | Purpose | Who |
|---|---|---|
| `GET /api/chat/rooms`, `POST /api/chat/rooms` | Conversations | Signed in |
| `GET /api/chat/messages/:roomId`, `POST /api/chat/messages` | Read and send messages | Signed in |
| `POST /api/chat/upload` | Send a file | Signed in |
| `GET /api/calls/ice-servers` | Connection servers for calls | Signed in |
| `GET /api/notifications/history`, `PATCH .../:id/read`, `PATCH .../read-all` | Own notifications | Signed in |
| `POST /api/notifications/broadcast` | Send a message to many users | Admin |
| `POST /api/payments/create-intent` | Start a card payment; 503 without a payment key | Signed in |
| `POST /api/payments/webhook` | Called by Stripe | Stripe |

## Live updates

Socket.IO runs on the same address, under `/socket.io`, with the sign-in token in `auth.token`. The SOS
monitor receives new emergencies and responder positions through it.
