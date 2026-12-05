# SWE-363-Project-Study-Assist-

This is the group project GitHub repository.

# Study Assist

**SWE 363 – Web Engineering | Milestone 5: Back-End Integration**

Here is the link to the Google Drive with all the documentation files:  
https://drive.google.com/drive/folders/1HsNHO6w32Jh5cBLam6g9L-5Blbzscl5s?usp=sharing

## 1. Project Overview

Study Assist is a web-based educational platform designed to help students and educators organize learning materials, create interactive study activities, and improve the learning experience.

The application provides educational libraries, quizzes, flashcards, AI-assisted study tools, and live quiz matches.

Study Assist supports three user roles: **Student, Educator, and Administrator**, each with different features and responsibilities.

This project is developed as part of SWE 363 – Web Engineering at King Fahd University of Petroleum and Minerals (KFUPM).

## 2. Main Features

The following features describe the Phase 5 application, organized by user role. Some features are connected to the back-end.

### Student Features

- Create personal study libraries and join existing libraries using joining codes.
- Access educational materials, quizzes, and flashcards.
- Take quizzes and review answers and scores.
- Study using interactive flashcards.
- Request explanations for incorrect quiz answers.
- Participate in live quiz matches.
- View learning progress and results.
- Submit comments on quiz questions to educator and report problems.

### Educator Features

- Create and manage educational libraries.
- Upload and organize course materials.
- Share library joining codes with students.
- Create quizzes manually or using AI-assisted generation.
- Create and manage flashcard sets using AI.
- Edit, preview, and publish quizzes.
- Host live quiz matches.
- View student results and performance analytics.
- Respond to student comments.

### Administrator Features

- Access an administrative dashboard.
- Search and manage user accounts.
- Approve or reject educator requests.
- Change user roles and account statuses.
- Suspend and reactivate user accounts.
- Delete user accounts.
- Review and manage support tickets.
- Manage advertisements displayed in the application.

### Shared Features

- User registration and login.
- Email verification.
- Resend email verification links.
- Forgot-password and password-reset functionality.
- Role-based authentication and authorization.
- Role-based dashboards.
- User profile management.
- Secure logout.
- Form validation and feedback messages.
- Navigation between application features.
- In-app notifications for published quizzes, comments and replies, support-ticket updates, and role changes.
- Email notifications when an account is suspended or reactivated.

## 3. Technologies Used

| Technology | Purpose |
|------------|---------|
| React | Front-end user interface |
| JavaScript (JSX) | Application logic and components |
| HTML5 | Web page structure |
| CSS3 | Styling and responsive layouts |
| Vite | Development server and build tool |
| React Router | Client-side navigation |
| Lucide React | Interface icons |
| Node.js | Back-end runtime environment |
| Express.js | Back-end API and routing |
| MongoDB Atlas | Cloud database |
| Mongoose | MongoDB object modeling |
| JSON Web Token (JWT) | Authentication and authorization |
| bcrypt | Password hashing |
| Nodemailer | Email verification and password reset emails |
| Git & GitHub | Version control and team collaboration |

## 4. Installation and Setup

### Prerequisites

Install or prepare the following before running the project:

- Node.js and npm
- Git
- A code editor, such as Visual Studio Code
- Access to the project's MongoDB Atlas development database
- Gmail SMTP credentials for authentication-related emails

### Installation Steps

**Step 1: Clone the repository**

```bash
git clone <repository-url>
```

**Step 2: Navigate to the project directory**

```bash
cd <project-folder>
```

**Step 3: Install dependencies**

```bash
npm install
```

### Environment Variables

Create a `.env` file in the project root using [`.env.example`](.env.example) as the reference. Use the documented development values for MongoDB, authentication, and email. Configure the AI provider settings listed in `.env.example` if you want to test AI-assisted features.

The back-end uses environment variables including:

```text
PORT
MONGODB_URI
JWT_SECRET
JWT_EXPIRES_IN
JWT_REFRESH_SECRET
JWT_REFRESH_EXPIRES_IN
EMAIL_HOST
EMAIL_PORT
EMAIL_USER
EMAIL_PASS
CLIENT_URL
GEMINI_API_KEY
GEMINI_MODEL
GEMINI_JUDGE_MODEL
GEMINI_TUTOR_MODEL
GEMINI_TRANSCRIBE_MODEL
GEMINI_FALLBACK_MODELS
AI_JUDGE
AI_LOG_USAGE
AI_DAILY_LIMIT_PER_USER
```

Use the values provided for the development environment where appropriate.

Do not commit the `.env` file, MongoDB credentials, JWT secrets, Gmail App Passwords, or any other real credentials to GitHub.

**Step 4: Start the back-end server**

```bash
npm run server
```

The API runs by default at:

```text
http://localhost:5001
```

A successful startup should connect the application to MongoDB Atlas.

**Step 5: Start the front-end development server**

Open another terminal and run:

```bash
npm run dev
```

**Step 6: Open the application**

Open the local URL displayed by Vite, typically:

```text
http://localhost:5173
```
### Check the Back End

With the Express server running, open `http://localhost:5001/api/health`, or run:

```bash
curl http://localhost:5001/api/health
```

The API should return a successful health response. Also check the server terminal for the MongoDB connection confirmation.

### Build for Production

To generate a production build:

```bash
npm run build
```

To preview the build locally:

```bash
npm run preview
```

## 5. Project Structure

The project organizes its React pages according to functionality and user roles. The back-end is organized separately under the `server` directory.

```text
src/
├── pages/
│   ├── public/
│   ├── user/
│   │   ├── shared/
│   │   ├── library/
│   │   ├── quiz/
│   │   ├── flashcards/
│   │   ├── live/
│   │   ├── student/
│   │   └── educator/
│   ├── admin/
│   └── data/
│       ├── index.js
│       ├── mockUsers.js
│       ├── mockLibraries.js
│       └── mockContent.js
└── App.jsx

server/
├── config/
├── controllers/
├── middleware/
├── models/
├── routes/
├── services/
├── utils/
└── server.js
```

### Folder Descriptions

- **public/** – Landing page, login, registration, email verification, and password-reset screens.
- **shared/** – Dashboards, profiles, comments, and problem reporting.
- **library/** – Library creation, joining, management, and material uploads.
- **quiz/** – Quiz creation, editing, participation, and results.
- **flashcards/** – Flashcard creation and study sessions.
- **live/** – Live quiz participation and hosting.
- **student/** – Student-specific study tools.
- **educator/** – Educator-specific publishing and analytics.
- **admin/** – Administrative dashboards and management interfaces.
- **data/** – Shared data-access functions and mock datasets used by project features that are not yet connected to their back-end services.
- **App.jsx** – Application routing and route protection.
- **server/config/** – Back-end configuration, including the MongoDB connection.
- **server/controllers/** – Request handling and application logic.
- **server/middleware/** – Authentication and authorization middleware.
- **server/models/** – Mongoose database models.
- **server/routes/** – Express API route definitions.
- **server/services/** – Supporting back-end services such as email delivery.
- **server/server.js** – Express server setup and application entry point.

## 6. How to Use

### Student

1. Create an account using the Sign Up page.
2. Verify the registered email address using the verification email.
3. Log in using the verified account.
4. Open the Student Dashboard.
5. Create a personal library or join an existing library using a joining code.
6. Access available educational materials.
7. Open quizzes or flashcards to study.
8. Use available study tools and review quiz results.
9. Open the profile page to view account information.
10. Log out when finished.

### Educator

1. Create an account and request educator access.
2. Verify the registered email address.
3. Wait for an administrator to approve the educator request.
4. Log in using the approved educator account.
5. Open the Educator Dashboard.
6. Create an educational library.
7. Share the library joining code with students.
8. Upload educational materials.
9. Create and manage quizzes and flashcards.
10. Use available publishing, live-match, and analytics features.

### Administrator

1. Log in using an administrator account.
2. Open the Admin Dashboard.
3. Navigate to User Management, Support Tickets, or Advertisements.
4. Search and review registered users.
5. Approve or reject educator requests.
6. Change user roles where appropriate.
7. Suspend or reactivate user accounts.
8. Delete test or unwanted user accounts where appropriate.

### Verify Phase 5 Locally

1. **Library and quiz:** As an educator, create a library and publish a quiz. As a student, join the library, take the quiz, and verify that the result is saved.
2. **Comments and notifications:** Post a comment as the student. Check the educator’s notification bell, reply as the educator, then check the student’s bell.
3. **Live Match:** Host a match from a published quiz as the educator. In a separate browser session, join as the student using the six-digit code. Finish the match and verify the student’s score and rank and the educator’s results and vote counts.
4. **Support tickets:** Submit a ticket as the student. As an administrator, confirm it appears in Support Tickets and test forwarding or deleting it.
5. **Advertisements:** Publish a test image as an administrator. Confirm it appears on the student and educator dashboards after refresh.

## 7. Test Accounts

Authentication is connected to MongoDB Atlas rather than relying on the previous mock user accounts.

Test accounts can be created through the Sign Up page and verified through the email-verification flow.

Administrator roles are managed through the database and the application's administrator user-management functionality.

The following demo accounts can also be used to test the application:

| Role | Email | Password |
|------|-------|----------|
| Student | `student.demo@example.com` | `Study123` |
| Educator | `educator.demo@example.com` | `Study123` |
| Administrator | `admin.demo@example.com` | `Study123` |

These accounts are intended for demonstration and testing purposes only.

## 8. Phase 5 Integration Status

Phase 5 connects the submitted React workflows to the Express API and MongoDB Atlas.

| Area | Phase 5 integration |
|------|---------------------|
| Accounts and administration | Registration, email verification, sign-in and session management, password reset, profiles, and administrator user management. |
| Libraries, materials, and study tools | Library ownership and membership, joining codes, material management, flashcard sets, and AI-assisted study tools. |
| Quizzes, comments, and analytics | Quiz creation and publishing, student attempts and saved results, comments and educator replies, and educator analytics. |
| Live Match | Match creation from published quizzes, authenticated joining, timed answers, scoring, and separate student and educator results. |
| Support tickets and advertisements | Persistent ticket submission and admin actions, plus image upload, publication, and saved advertisement history. |
| Notifications | In-app alerts for quiz publication, comments and replies, tickets, and role changes, plus account-status emails. |

### Mock Data and Simulated Functionality

Some project features outside authentication and user management may still use mock data or simulated operations while their back-end integration is under development.

These may include libraries, educational content, quizzes, flashcards, live matches, and other features depending on the current integration status of each team component.

The presence of mock datasets in the repository does not mean that authentication and administrator user management still depend on mock users. Those features are connected to the back-end and MongoDB Atlas.

## 9. Back-End API

The Study Assist back end provides REST APIs for account management, learning content, quizzes, Live Match, support tickets, advertisements, and notifications.

The default API base URL is:

```text
http://localhost:5001
```

### Authentication Routes

Base path:

```text
/api/auth
```

| Method | Endpoint | Description | Authentication |
|--------|----------|-------------|----------------|
| POST | `/register` | Create a new user account | No |
| GET | `/verify-email?token=...` | Verify a user's email address | No |
| POST | `/resend-verification` | Send a new email verification link | No |
| POST | `/login` | Authenticate a user | No |
| GET | `/me` | Get the currently authenticated user | Bearer token |
| POST | `/refresh` | Generate a new access token | Refresh token |
| POST | `/logout` | Log out and revoke the current refresh session | Bearer token |
| POST | `/forgot-password` | Request a password-reset email | No |
| POST | `/reset-password?token=...` | Reset a password using a reset token | No |

#### Register Example

```json
{
  "fullName": "Test Student",
  "email": "student@example.com",
  "password": "Study123",
  "confirmPassword": "Study123",
  "requestEducator": false
}
```

#### Login Example

```json
{
  "email": "student@example.com",
  "password": "Study123"
}
```

Successful login returns the authenticated user together with the access and refresh tokens required by the authentication flow.

#### Resend Verification Example

```json
{
  "email": "student@example.com"
}
```

#### Forgot Password Example

```json
{
  "email": "student@example.com"
}
```

For security, the forgot-password endpoint returns a generic response rather than revealing whether an email address is registered.

#### Reset Password Example

```json
{
  "password": "NewStudy123",
  "confirmPassword": "NewStudy123"
}
```

The reset token is provided through the `token` query parameter in the password-reset link.

### User Profile Routes

Base path:

```text
/api/users
```

All profile routes require authentication.

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/profile` | Retrieve the authenticated user's profile |
| PUT | `/profile` | Update supported profile information |

Authenticated requests include the access token in the request header:

```text
Authorization: Bearer <access-token>
```

### Administrator Routes

Base path:

```text
/api/admin
```

All routes in this section require both authentication and the `admin` role.

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/users` | Get, search, and filter users |
| PATCH | `/users/:id/approve-educator` | Approve an educator request |
| PATCH | `/users/:id/reject-educator` | Reject an educator request |
| PATCH | `/users/:id/role` | Change a user's role |
| PATCH | `/users/:id/suspend` | Suspend a user account |
| PATCH | `/users/:id/reactivate` | Reactivate a suspended account |
| DELETE | `/users/:id` | Delete a user account |

The user-list endpoint supports optional search and filtering parameters implemented by the administrator controller.

#### Change Role Example

```json
{
  "role": "educator"
}
```

Supported roles are:

```text
student
educator
admin
```

#### Administrator Authorization

Administrator routes use authentication and role-authorization middleware before allowing access.

Protected administrator operations include safeguards against unauthorized access and protected self-management actions.

### User Profile

```text
GET    /api/users/profile
PUT    /api/users/profile
```

Profile routes allow authenticated users to retrieve and update supported profile information.

### Administrator User Management

```text
GET     /api/admin/users
PATCH   /api/admin/users/:id/approve-educator
PATCH   /api/admin/users/:id/reject-educator
PATCH   /api/admin/users/:id/role
PATCH   /api/admin/users/:id/suspend
PATCH   /api/admin/users/:id/reactivate
DELETE  /api/admin/users/:id
```

Administrator routes are protected by authentication and administrator-role authorization.

The user-list endpoint supports the search and filtering options implemented by the back-end.

> Detailed request parameters and response examples should match the final route and controller implementation.

## 10. Security and Authentication

The authentication system includes several security measures:

- Passwords are hashed before storage.
- JWT access tokens are used for authenticated requests.
- Refresh tokens support session renewal.
- Stored refresh tokens are protected and can be revoked.
- Email verification is required before login.
- Verification tokens are securely generated and expire.
- Password-reset tokens are securely generated, hashed before storage, expire after a limited time, and cannot be reused after a successful reset.
- Repeated failed login attempts can temporarily lock an account.
- Suspended users are prevented from normal account access.
- Administrator APIs require administrator authorization.
- Administrators are prevented from performing protected self-management actions.
- Protection is included to preserve at least one active administrator.
- Sensitive configuration is stored in environment variables rather than source code.

## 11. Team Members

| Team Member | Responsibilities |
|-------------|------------------|
| [Juana] | [LIB-01 TO LIB-06, STU-01, STU-02 and ADM-02; Library management; materials upload and storage; flashcards CRUD; comments and replies; access control; library cascading deletion; frontend–backend integration; API testing and debugging.] |
| Zainab | PUB-01 to PUB-06, SHR-01 to SHR-04, and ADM-01; implemented back-end authentication and user management integration, including MongoDB Atlas connection, user registration, email verification, login and JWT authentication, role-based authorization, account lockout, profile management, logout and refresh tokens, forgot/reset password, and administrator user management (educator approval/rejection, role changes, suspension/reactivation, and user deletion). |
| [Layan] | [QZ-01, QZ-02, QZ-03, QZ-04, QZ-05, QZ-06, QZ-07, EDU-01, EDU-02, ADM-03, ADM-04] |
| [Jude] | [the remaining components] |

The project is developed collaboratively using Git and GitHub. Team members work on assigned components and contribute their changes to the shared repository.

## 12. Additional Documentation

- **Google Drive Documentation:** See the project documentation link at the top of this README.
- **AI Usage Declaration:** See `AI_USAGE.md`.
- **Course:** SWE 363 – Web Engineering
- **University:** King Fahd University of Petroleum and Minerals (KFUPM)

---

*Study Assist – SWE 363 Team Project*