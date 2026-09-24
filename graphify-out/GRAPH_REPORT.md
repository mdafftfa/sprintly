# Graph Report - agsatu-task-manager  (2026-09-24)

## Corpus Check
- Corpus is ~47,633 words - fits in a single context window. You may not need a graph.

## Summary
- 890 nodes · 1651 edges · 52 communities (46 shown, 6 thin omitted)
- Extraction: 92% EXTRACTED · 8% INFERRED · 0% AMBIGUOUS · INFERRED: 133 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Backend Dependencies
- Database Schema DDL
- Comment and Gitea Controllers
- Auth Controller
- Workspace Controller
- Upload and Rate Limiting
- Backend Docs and Concepts
- Card Controller
- App Shell and Routing
- Doc Wiki Controller
- Time Tracking Controller
- Card Modal and UI Primitives
- List Controller
- Gitea Service
- Frontend Deps and Hooks
- Board View and Guide
- Auth Context and Timer Widget
- Activity Timeline and Push Feed
- Auth Service
- Express App Wiring
- Test Harness
- Workspace Service
- Import Modal and Time Panel UI
- Gitea OAuth Service
- Auth Middleware and Routes
- Error Handling and Tests
- Request Validation
- Card Service
- Frontend Runtime Dependencies
- Gitea REST Client
- Time Tracking Routes
- List Routes
- Config and Mailer
- Board Routes
- Doc Routes
- Label Routes
- Board Controller and Impact
- Permission Service
- Board Service
- ApiError Type
- Frontend Build Tooling
- Prisma Client and Notifications
- Comment Service
- Impact Service
- Docker Compose Setup
- Webhook and Checklist Refs
- NPM Scripts
- Toggle Test Script

## God Nodes (most connected - your core abstractions)
1. `react` - 36 edges
2. `lucide-react` - 32 edges
3. `api` - 28 edges
4. `react-hot-toast` - 24 edges
5. `useAuth()` - 20 edges
6. `GiteaClient` - 16 edges
7. `useConfirm()` - 15 edges
8. `react-router-dom` - 14 edges
9. `Button()` - 14 edges
10. `express` - 13 edges

## Surprising Connections (you probably didn't know these)
- `Permission Roles` --semantically_similar_to--> `Role Model (Owner/Admin/Member)`  [INFERRED] [semantically similar]
  backend/README.md → USER_GUIDE.md
- `PAT Encryption (AES-256-GCM)` --semantically_similar_to--> `Personal Access Token (PAT)`  [INFERRED] [semantically similar]
  backend/README.md → USER_GUIDE.md
- `Webhook HMAC Verification` --semantically_similar_to--> `Webhook`  [INFERRED] [semantically similar]
  backend/README.md → USER_GUIDE.md
- `One Workspace = One Gitea Repo` --conceptually_related_to--> `Gitea OAuth2 App`  [AMBIGUOUS]
  USER_GUIDE.md → backend/README.md
- `AGSATU Task Manager` --references--> `React + Vite Frontend`  [INFERRED]
  README.md → frontend/README.md

## Import Cycles
- 2-file cycle: `backend/src/services/authService.js -> backend/src/services/giteaService.js -> backend/src/services/authService.js`

## Hyperedges (group relationships)
- **Gitea Integration Flow** — backend_readme_oauth2, backend_readme_pat_encryption, backend_readme_webhook_hmac, user_guide_pat, user_guide_webhook, user_guide_repo_workspace_link, user_guide_auto_done [INFERRED 0.85]
- **Kanban Hierarchy** — user_guide_workspace, user_guide_board, user_guide_list_column, user_guide_card, user_guide_checklist_card, user_guide_checklist_kolom [EXTRACTED 0.85]
- **Local Deployment Stack** — docker_compose_db_service, docker_compose_backend_service, backend_readme_docker_setup, frontend_readme_react_vite [INFERRED 0.75]

## Communities (52 total, 6 thin omitted)

### Community 0 - "Backend Dependencies"
Cohesion: 0.05
Nodes (42): dependencies, bcryptjs, cors, dotenv, express, express-validator, jsonwebtoken, morgan (+34 more)

### Community 1 - "Database Schema DDL"
Cohesion: 0.08
Nodes (35): "activity_log", "boards", "card_assignees", "card_labels", "cards", "comments", "gitea_links", gitea_links_card_id_gitea_issue_id_gitea_repo_owner_gitea_r_key (+27 more)

### Community 2 - "Comment and Gitea Controllers"
Cohesion: 0.05
Nodes (18): asyncHandler, commentService, create(), remove(), asyncHandler, giteaService, listImportableIssues(), listRepoIssues() (+10 more)

### Community 3 - "Auth Controller"
Cohesion: 0.07
Nodes (27): ApiError, asyncHandler, authService, env, giteaCallback(), giteaOAuthService, impactService, login() (+19 more)

### Community 4 - "Workspace Controller"
Cohesion: 0.06
Nodes (27): acceptInvite(), asyncHandler, connectGiteaRepo(), create(), declineInvite(), disconnectGiteaRepo(), impactService, inviteMember() (+19 more)

### Community 5 - "Upload and Rate Limiting"
Cohesion: 0.08
Nodes (25): createRateLimiter(), ALLOWED_MIME, ApiError, multer, storage, upload, { authenticate }, { createRateLimiter } (+17 more)

### Community 6 - "Backend Docs and Concepts"
Cohesion: 0.09
Nodes (28): Express + Prisma Backend, Known Limitations, Gitea OAuth2 App, PAT Encryption (AES-256-GCM), Permission Roles, Rate Limiting, Webhook HMAC Verification, Frontend HTML Entry (+20 more)

### Community 7 - "Card Controller"
Cohesion: 0.08
Nodes (24): addAssignee(), addChecklistItem(), addLabel(), asyncHandler, cardService, create(), listActivity(), remove() (+16 more)

### Community 8 - "App Shell and Routing"
Cohesion: 0.24
Nodes (16): GuestRoute(), ProtectedRoute(), AuthLayout(), FEATURES, Layout(), Notifications(), Input, useAuth() (+8 more)

### Community 9 - "Doc Wiki Controller"
Cohesion: 0.09
Nodes (18): asyncHandler, create(), giteaService, listTree(), remove(), restore(), search(), service (+10 more)

### Community 10 - "Time Tracking Controller"
Cohesion: 0.08
Nodes (8): asyncHandler, listByCard(), report(), service, summaryByBoard(), ApiError, permissionService, prisma

### Community 11 - "Card Modal and UI Primitives"
Cohesion: 0.14
Nodes (17): CardModal(), GiteaPanel(), Badge(), colors, Skeleton(), PhotoUploadWithCrop(), useConfirm(), useWorkspaceMembers() (+9 more)

### Community 12 - "List Controller"
Cohesion: 0.09
Nodes (18): addChecklistItem(), asyncHandler, create(), listChecklist(), listService, pushTracker(), remove(), removeChecklistItem() (+10 more)

### Community 13 - "Gitea Service"
Cohesion: 0.14
Nodes (19): ApiError, authService, env, fetch, fetchIssueForList(), getClientForUser(), getWorkspaceGiteaRepo(), getWorkspaceGiteaRepoForList() (+11 more)

### Community 14 - "Frontend Deps and Hooks"
Cohesion: 0.11
Nodes (19): name, private, type, version, useDebounce(), WikiPage(), autoprefixer, axios (+11 more)

### Community 15 - "Board View and Guide"
Cohesion: 0.12
Nodes (15): BoardGuideModal(), LEGEND, PLACEMENTS, STEPS, BoardView(), CardItem(), Column(), GiteaActivityFeed() (+7 more)

### Community 16 - "Auth Context and Timer Widget"
Cohesion: 0.13
Nodes (14): App(), formatDuration(), TimerWidget(), AuthContext, AuthProvider(), ConfirmProvider(), TimerContext, TimerProvider() (+6 more)

### Community 17 - "Activity Timeline and Push Feed"
Cohesion: 0.24
Nodes (11): ACTION_DESCRIBERS, ActivityTimeline(), describeActivity(), FIELD_LABELS, PRIORITY_DOT, ChecklistPanel(), CommentList(), Avatar() (+3 more)

### Community 18 - "Auth Service"
Cohesion: 0.12
Nodes (15): ApiError, bcrypt, crypto, { encrypt, decrypt }, env, getDecryptedPat(), prisma, { sendMail } (+7 more)

### Community 19 - "Express App Wiring"
Cohesion: 0.11
Nodes (18): app, authRoutes, boardRoutes, cardRoutes, commentRoutes, cors, docRoutes, env (+10 more)

### Community 20 - "Test Harness"
Cohesion: 0.13
Nodes (15): backendRoot, dotenv, { execFileSync }, { getTestDatabaseUrl, maskDatabaseUrl }, path, backendRoot, path, dotenv (+7 more)

### Community 21 - "Workspace Service"
Cohesion: 0.16
Nodes (10): acceptInvite(), ApiError, connectGiteaRepo(), create(), declineInvite(), disconnectGiteaRepo(), inviteMember(), permissionService (+2 more)

### Community 22 - "Import Modal and Time Panel UI"
Cohesion: 0.21
Nodes (11): formatDuration(), TimeTrackingPanel(), Button(), variants, Modal(), sizes, ImageCropModal(), ConfirmContext (+3 more)

### Community 23 - "Gitea OAuth Service"
Cohesion: 0.19
Nodes (16): ApiError, assertConfigured(), buildAuthorizeUrl(), cleanupExpiredStates(), consumeState(), createState(), crypto, env (+8 more)

### Community 24 - "Auth Middleware and Routes"
Cohesion: 0.14
Nodes (13): ApiError, authenticate(), env, jwt, prisma, { authenticate }, ctrl, express (+5 more)

### Community 25 - "Error Handling and Tests"
Cohesion: 0.13
Nodes (13): ApiError, errorHandler(), notFoundHandler(), api, app, authRoutes, createdEmails, { errorHandler } (+5 more)

### Community 26 - "Request Validation"
Cohesion: 0.15
Nodes (13): ApiError, validate(), { validationResult }, { authenticate }, { createSchema }, ctrl, express, router (+5 more)

### Community 27 - "Card Service"
Cohesion: 0.17
Nodes (9): addAssignee(), addChecklistItem(), addLabel(), ApiError, create(), permissionService, prisma, update() (+1 more)

### Community 28 - "Frontend Runtime Dependencies"
Cohesion: 0.12
Nodes (16): dependencies, axios, date-fns, @dnd-kit/core, @dnd-kit/sortable, @dnd-kit/utilities, lucide-react, react (+8 more)

### Community 29 - "Gitea REST Client"
Cohesion: 0.26
Nodes (3): ensureWebhookRegistered(), getCardGiteaDetails(), GiteaClient

### Community 30 - "Time Tracking Routes"
Cohesion: 0.19
Nodes (12): { authenticate }, ctrl, express, router, {
  startSchema,
  stopSchema,
  manualSchema,
  updateSchema,
}, { validate }, { body, param }, cardIdParam (+4 more)

### Community 31 - "List Routes"
Cohesion: 0.21
Nodes (11): { authenticate }, {
  createSchema,
  updateSchema,
  checklistItemCreateSchema,
  checklistItemUpdateSchema,
}, ctrl, express, router, { validate }, { body, param }, checklistItemCreateSchema (+3 more)

### Community 32 - "Config and Mailer"
Cohesion: 0.18
Nodes (9): dotenv, env, missing, required, requestPasswordReset(), env, nodemailer, sendMail() (+1 more)

### Community 33 - "Board Routes"
Cohesion: 0.22
Nodes (9): { authenticate }, { createSchema, updateSchema }, ctrl, express, router, { validate }, { body, param }, createSchema (+1 more)

### Community 34 - "Doc Routes"
Cohesion: 0.22
Nodes (9): { authenticate }, { createSchema, updateSchema }, ctrl, express, router, { validate }, { body, param }, createSchema (+1 more)

### Community 35 - "Label Routes"
Cohesion: 0.22
Nodes (9): { authenticate }, { createSchema, updateSchema }, ctrl, express, router, { validate }, { body, param }, createSchema (+1 more)

### Community 36 - "Board Controller and Impact"
Cohesion: 0.20
Nodes (6): asyncHandler, boardService, create(), impactService, remove(), update()

### Community 37 - "Permission Service"
Cohesion: 0.31
Nodes (9): ApiError, getUserRoleInWorkspace(), getWorkspaceIdFromBoard(), getWorkspaceIdFromCard(), getWorkspaceIdFromList(), prisma, requireAdmin(), requireMembership() (+1 more)

### Community 38 - "Board Service"
Cohesion: 0.22
Nodes (5): ApiError, create(), permissionService, prisma, update()

### Community 40 - "Frontend Build Tooling"
Cohesion: 0.25
Nodes (8): devDependencies, autoprefixer, postcss, tailwindcss, @types/react, @types/react-dom, vite, @vitejs/plugin-react

### Community 41 - "Prisma Client and Notifications"
Cohesion: 0.29
Nodes (3): prisma, { PrismaClient }, prisma

### Community 42 - "Comment Service"
Cohesion: 0.29
Nodes (4): ApiError, create(), permissionService, prisma

### Community 43 - "Impact Service"
Cohesion: 0.29
Nodes (3): ApiError, permissionService, prisma

### Community 44 - "Docker Compose Setup"
Cohesion: 0.67
Nodes (4): Docker Setup, Backend Service (compose), PostgreSQL Service (compose), Loopback-only Port Binding

### Community 45 - "Webhook and Checklist Refs"
Cohesion: 0.50
Nodes (4): extractIssueNumbers(), handleWebhook(), recordChecklistRefs(), syncListChecklistItemsForIssue()

### Community 46 - "NPM Scripts"
Cohesion: 0.50
Nodes (4): scripts, build, dev, preview

## Ambiguous Edges - Review These
- `One Workspace = One Gitea Repo` → `Gitea OAuth2 App`  [AMBIGUOUS]
  USER_GUIDE.md · relation: conceptually_related_to

## Knowledge Gaps
- **309 isolated node(s):** `name`, `version`, `description`, `main`, `dev` (+304 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 426 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **What is the exact relationship between `One Workspace = One Gitea Repo` and `Gitea OAuth2 App`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **Why does `express` connect `Request Validation` to `Backend Dependencies`, `Board Routes`, `Doc Routes`, `Label Routes`, `Workspace Controller`, `Upload and Rate Limiting`, `Card Controller`, `Express App Wiring`, `Auth Middleware and Routes`, `Error Handling and Tests`, `Time Tracking Routes`, `List Routes`?**
  _High betweenness centrality (0.034) - this node is a cross-community bridge._
- **Why does `@prisma/client` connect `Backend Dependencies` to `Prisma Client and Notifications`?**
  _High betweenness centrality (0.015) - this node is a cross-community bridge._
- **What connects `name`, `version`, `description` to the rest of the system?**
  _309 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Backend Dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.045454545454545456 - nodes in this community are weakly interconnected._
- **Should `Database Schema DDL` be split into smaller, more focused modules?**
  _Cohesion score 0.08416389811738649 - nodes in this community are weakly interconnected._
- **Should `Comment and Gitea Controllers` be split into smaller, more focused modules?**
  _Cohesion score 0.05405405405405406 - nodes in this community are weakly interconnected._