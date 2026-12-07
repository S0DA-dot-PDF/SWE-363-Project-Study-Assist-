# SWE-363-Project-Study-Assist-

This is the group project GitHub repository.

# Study Assist

**SWE 363 – Web Engineering | Milestone 6: Deployment Integration**

Here is the link to the Google Drive with all the documentation files:  
https://drive.google.com/drive/folders/1HsNHO6w32Jh5cBLam6g9L-5Blbzscl5s?usp=sharing

> **Deployment Note – Email Verification:**  
> New account registration is functioning correctly, and newly registered users are successfully stored in MongoDB Atlas. However, the deployed application is hosted on **Render**, which is the cloud hosting service used to run the application's production server and make the website/back-end accessible online. Under the current Render hosting configuration/plan, the SMTP connection required to send verification emails is restricted and requires a paid upgrade. Therefore, verification emails may not be delivered from the deployed version even though account registration itself succeeds. Email verification was tested successfully in the local development environment. This is a deployment-platform limitation rather than a failure of the registration or database functionality.

## 1. Project Overview

Study Assist is a web-based educational platform designed to help students and educators organize learning materials, create interactive study activities, and improve the learning experience.

The application provides educational libraries, quizzes, flashcards, AI-assisted study tools, and live quiz matches.

Study Assist supports three user roles: **Student, Educator, and Administrator**, each with different features and responsibilities.

This project is developed as part of SWE 363 – Web Engineering at King Fahd University of Petroleum and Minerals (KFUPM).

## 2. Main Features

The following features describe the Phase 5 application, organized by user role. All features are connected to the Express back-end and MongoDB.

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
| Bootstrap | Base styles and layout utilities |
| Vite | Development server and build tool |
| React Router | Client-side navigation |
| Lucide React | Interface icons |
| Node.js | Back-end runtime environment |
| Express.js | Back-end API and routing |
| MongoDB Atlas | Cloud database |
| Mongoose | MongoDB object modeling |
| MongoDB GridFS | Storage for uploaded material files and advertisement images |
| Multer | Handling file uploads (PDF and DOCX) |
| JSZip | Checking uploaded DOCX files |
| pdf-parse and Mammoth | Reading text from uploaded PDF and DOCX files for the AI |
| Google Gemini API (`@google/genai`) | AI quiz and flashcard generation, and the AI tutor chat |
| JSON Web Token (JWT) | Authentication and authorization |
| bcrypt | Password hashing |
| Nodemailer | Email verification and password reset emails |
| CORS and dotenv | Front-end access to the API and environment configuration |
| Nodemon | Restarting the server automatically during development |
| Git & GitHub | Version control and team collaboration |

## 4. Installation and Setup

### Prerequisites

Install or prepare the following before running the project:

- Node.js and npm
- Git
- A code editor, such as Visual Studio Code
- Access to the project's MongoDB Atlas development database
- Gmail SMTP credentials for authentication-related emails
- A Google Gemini API key for the AI features (free from https://aistudio.google.com/apikey)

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

| Variable | Purpose | Required |
|----------|---------|----------|
| `PORT` | Port of the back-end server (default `5001`) | No |
| `MONGODB_URI` | MongoDB Atlas connection string | Yes |
| `JWT_SECRET` | Secret for signing access tokens | Yes |
| `JWT_EXPIRES_IN` | Access token lifetime (default `15m`) | No |
| `JWT_REFRESH_SECRET` | Secret for signing refresh tokens | Yes |
| `JWT_REFRESH_EXPIRES_IN` | Refresh token lifetime (default `7d`) | No |
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASS` | Gmail SMTP settings for verification and password reset emails | Yes, for sign up and password reset |
| `CLIENT_URL` | Front-end address, used for CORS and for links in emails | Yes |
| `GEMINI_API_KEY` | Google Gemini API key for the AI features | Yes, for AI features |
| `GEMINI_MODEL` | Model for generating questions and flashcards | No |
| `GEMINI_JUDGE_MODEL` | Model for the second check of generated questions | No |
| `GEMINI_TUTOR_MODEL` | Model for the AI tutor chat | No |
| `GEMINI_TRANSCRIBE_MODEL` | Model for reading scanned PDFs | No |
| `GEMINI_FALLBACK_MODELS` | Models tried in order when the main model is busy | No |
| `AI_JUDGE` | Set to `off` to skip the second check of generated questions | No |
| `AI_LOG_USAGE` | Set to `off` to stop logging AI token usage | No |
| `AI_DAILY_LIMIT_PER_USER` | AI requests allowed per user per day (default `30`) | No |

The front end reads two optional variables when it is built: `VITE_API_URL` (default `http://localhost:5001/api`) and `VITE_API_ORIGIN` (default `http://localhost:5001`).

Do not commit the `.env` file, MongoDB credentials, JWT secrets, Gmail App Passwords, API keys, or any other real credentials to GitHub.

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

### Build for Production" and its content -->

### Build for Production

To build the front end and serve it from the back-end server:

```bash
npm run build
npm start
```

After the build, the server serves both the API and the website at `http://localhost:5001`.

To preview the front-end build alone:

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
├── config/          (db.js, ai.js)
├── controllers/
├── middleware/
├── models/
├── routes/
├── services/
│   └── ai/          (Gemini client, generators, tutor, prompts/)
├── utils/
└── server.js
```

### Folder Descriptions

- **public/** – Landing page, login, registration, email verification, and password-reset screens.
- **shared/** – Dashboards, profiles, comments, and problem reporting.
- **library/** – Library creation, joining, management, and material uploads.
- **quiz/** – Quiz creation, editing, taking quizzes, and results.
- **flashcards/** – Flashcard creation and study sessions.
- **live/** – Live quiz participation and hosting.
- **student/** – The student's flashcard list and the AI tutor chat.
- **educator/** – Quiz analytics and results export.
- **admin/** – Administrative dashboards and management interfaces.
- **data/** – Functions that call the back-end API (`index.js`). The mock files are left over from the front-end prototype.
- **App.jsx** – Application routing and route protection.
- **server/config/** – MongoDB connection (`db.js`) and AI settings (`ai.js`).
- **server/controllers/** – Request handling and application logic.
- **server/middleware/** – Authentication, role checks, file uploads, and the AI daily limit.
- **server/models/** – Mongoose database models.
- **server/routes/** – Express API route definitions.
- **server/services/** – Email delivery, file storage, flashcards, notifications, and the AI service (`services/ai/`).
- **server/utils/** – Validation, scoring, and joining-code helpers.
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
| Library management | Library creation, ownership and membership, unique joining codes, role-based access, and conditional cascading deletion using MongoDB transactions. |
| Materials management | PDF and DOCX uploads, GridFS file storage, file validation, material retrieval and deletion, and authorized material access. |
| Flashcards | Flashcard set creation using AI, retrieval, editing and deleting, shared library access, owner-only modification. |
| Comments and replies | Authenticated comment submission, educator replies, access control, and notifications for comments and replies. |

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

### Library Routes

Base path:

```text
/api/libraries
```

All library routes require a Bearer token from a student or educator. A library is accessible to its owner and its members.

| Method | Endpoint | Description | Authentication |
|--------|----------|-------------|----------------|
| POST | `/` | Create a library (a joining code is generated) | Bearer token |
| GET | `/` | Get the user's owned and joined libraries | Bearer token |
| GET | `/:id` | Get one library | Bearer token (owner or member) |
| PATCH | `/:id` | Update the name, course code, or description | Bearer token (owner) |
| DELETE | `/:id` | Delete the library and its materials, flashcards, and quizzes | Bearer token (owner) |
| POST | `/join` | Join a library with its joining code | Bearer token (student) |
| POST | `/:id/regenerate-code` | Generate a new joining code | Bearer token (owner) |
| GET | `/:id/members` | Get the library members | Bearer token (owner) |
| POST | `/:id/materials` | Upload a material | Bearer token (owner) |
| GET | `/:id/materials` | Get the library materials | Bearer token (owner or member) |
| POST | `/:id/flashcards` | Create a flashcard set | Bearer token (owner) |
| GET | `/:id/flashcards` | Get the library flashcard sets | Bearer token (owner or member) |

#### Create Library Example

```json
{
  "name": "Biology 101",
  "courseCode": "BIO101",
  "description": "Notes and quizzes for the biology course"
}
```

#### Join Library Example

```json
{
  "joinCode": "<joining-code>"
}
```

A library cannot be deleted if its quizzes have attempts, student comments, or live matches (`409`); otherwise its content is deleted with it.

### Material Routes

Base path:

```text
/api/materials
```

All material routes require a Bearer token from a student or educator. Materials are uploaded through `POST /api/libraries/:id/materials`.

| Method | Endpoint | Description | Authentication |
|--------|----------|-------------|----------------|
| GET | `/:id/download` | Download a material file | Bearer token (owner or member) |
| PATCH | `/:id` | Rename a material | Bearer token (owner) |
| PUT | `/:id/file` | Replace a material's file | Bearer token (owner) |
| DELETE | `/:id` | Delete a material | Bearer token (owner) |

#### Upload Material Example

This request uses `multipart/form-data`:

```text
name   Display name of the material
file   PDF or DOCX file (up to 5 MB)
```

Files are stored in MongoDB GridFS.

#### Rename Material Example

```json
{
  "name": "Chapter 3 – Photosynthesis"
}
```

### Flashcard Routes

Base path:

```text
/api/flashcards
```

All flashcard routes require a Bearer token from a student or educator. Sets are created through `POST /api/libraries/:id/flashcards`; library members can view and study them, and only the library owner can change them.

| Method | Endpoint | Description | Authentication |
|--------|----------|-------------|----------------|
| GET | `/` | Get flashcard sets from all accessible libraries | Bearer token |
| GET | `/:id` | Get one flashcard set with its cards | Bearer token (owner or member) |
| PATCH | `/:id` | Update the set title or difficulty | Bearer token (owner) |
| DELETE | `/:id` | Delete a flashcard set | Bearer token (owner) |
| POST | `/:id/cards` | Add a card | Bearer token (owner) |
| PATCH | `/:id/cards/:cardId` | Update a card | Bearer token (owner) |
| DELETE | `/:id/cards/:cardId` | Delete a card | Bearer token (owner) |

#### Create Flashcard Set Example

```json
{
  "title": "Photosynthesis terms",
  "difficulty": "medium",
  "sourceFiles": ["chapter3.pdf"],
  "cards": [
    { "front": "Chlorophyll", "back": "The green pigment that absorbs light energy." }
  ]
}
```

A set can have up to 100 cards. Titles are up to 80 characters, card fronts up to 500, and backs up to 2000. Difficulty is `easy`, `medium`, or `hard`.

#### Add Card Example

```json
{
  "front": "Stroma",
  "back": "The fluid inside the chloroplast, around the thylakoids."
}
```

### Comment Routes

Base path:

```text
/api/comments
```

All comment routes require a Bearer token from a student or educator. Students comment on questions from their latest submitted attempt of a quiz; the educator who owns the quiz replies.

| Method | Endpoint | Description | Authentication |
|--------|----------|-------------|----------------|
| GET | `/eligible-quizzes` | Get the quizzes and questions the student can comment on | Bearer token (student) |
| GET | `/` | Get the user's comments (students: their own; educators: comments sent to them) | Bearer token |
| POST | `/` | Post a comment on a quiz question | Bearer token (student) |
| POST | `/:id/reply` | Reply to a comment | Bearer token (educator) |
| PATCH | `/:id/resolve` | Mark a comment as resolved | Bearer token (educator) |

#### Post Comment Example

```json
{
  "quizId": "<quiz-id>",
  "attemptId": "<attempt-id>",
  "questionId": "<question-id>",
  "text": "Why is option B wrong here?"
}
```

#### Reply Example

```json
{
  "text": "Option B describes the light reactions, not the Calvin cycle."
}
```

Comments and replies can be up to 1000 characters.

### Quiz Routes

Base path:

```text
/api/quizzes
```

All quiz routes require a Bearer token from a student or educator. Only the library owner can create quizzes in a library, and only the quiz owner can edit, publish, delete, or view results. Library members see published quizzes only, without the correct answers.

| Method | Endpoint | Description | Authentication |
|--------|----------|-------------|----------------|
| GET | `/` | List quizzes in the user's libraries (optional `?libraryId=...`) | Bearer token |
| POST | `/` | Create a draft quiz in a library | Bearer token (library owner) |
| GET | `/:id/edit` | Get the full quiz with correct answers, for the editor | Bearer token (quiz owner) |
| PATCH | `/:id` | Update the title, description, or availability dates | Bearer token (quiz owner) |
| DELETE | `/:id` | Delete the quiz (archived instead if it has results) | Bearer token (quiz owner) |
| PUT | `/:id/questions` | Save the draft: replace all questions (add, edit, delete, reorder) | Bearer token (quiz owner) |
| POST | `/:id/questions/ai` | Add AI-generated questions kept by the owner (up to 30 at once) | Bearer token (quiz owner) |
| POST | `/:id/publish` | Publish the quiz after it passes every check | Bearer token (quiz owner) |
| POST | `/:id/unpublish` | Move the quiz back to draft (results are kept) | Bearer token (quiz owner) |
| GET | `/:id/analytics` | Results summary, student results, and per-question analysis | Bearer token (quiz owner) |
| GET | `/:id/analytics/export` | Download the results as a CSV file | Bearer token (quiz owner) |

#### Create Quiz Example

```json
{
  "libraryId": "<library-id>",
  "title": "Photosynthesis Quiz",
  "description": "Chapter 3 review"
}
```

#### Save Questions Example

```json
{
  "questions": [
    {
      "question": "Which organelle carries out photosynthesis?",
      "options": ["Mitochondria", "Chloroplast", "Nucleus", "Ribosome"],
      "correctAnswer": 1,
      "explanation": "Chloroplasts contain chlorophyll, which captures light energy.",
      "timeLimitSeconds": 30,
      "points": 1
    }
  ]
}
```

Each question needs 2 or 4 different options, `correctAnswer` as the index of the right option, a time limit between 5 and 300 seconds, and 1 to 100 points. A quiz needs a title and at least one question before it can be published.

#### Update Settings Example

```json
{
  "description": "Chapter 3 review: light reactions and the Calvin cycle",
  "availableUntil": "2026-12-31T23:59:00.000Z"
}
```

The analytics and export routes accept optional `from`, `to`, `search`, `sort`, and `order` query parameters.

### Quiz Attempt Routes

Base path:

```text
/api/attempts
```

All attempt routes require a Bearer token from a student or educator who can access the quiz. Each question has its own time limit, and attempts move forward only.

| Method | Endpoint | Description | Authentication |
|--------|----------|-------------|----------------|
| POST | `/` | Start an attempt, or resume the open one at the same question | Bearer token |
| GET | `/` | List the user's attempts (optional `?quizId=...`) | Bearer token |
| GET | `/summary` | Total points and the five most recent scores (for the dashboard) | Bearer token |
| GET | `/:id` | Get an attempt; submitted attempts include the scored answers | Bearer token (attempt owner) |
| PATCH | `/:id/answers` | Save answers and move to the next question | Bearer token (attempt owner) |
| POST | `/:id/submit` | Submit the attempt; the server calculates the score | Bearer token (attempt owner) |

#### Start Attempt Example

```json
{
  "quizId": "<quiz-id>"
}
```

#### Save Answers Example

```json
{
  "answers": [
    { "questionId": "<question-id>", "selected": 1 }
  ],
  "currentQuestionIndex": 1
}
```

Answers to questions before the current one cannot be changed.

#### Submit Attempt Example

```json
{
  "answers": [
    { "questionId": "<question-id>", "selected": 0 }
  ]
}
```

A submitted attempt returns the score, maximum score, percentage, and each question with the correct answer and explanation.

### AI Routes

Base path:

```text
/api/ai
```

All AI routes require a Bearer token from a student or educator. Generation and tutor requests count toward a daily limit per user (`AI_DAILY_LIMIT_PER_USER`, default 30). The AI routes return generated content and do not save quizzes or flashcards; saving is done through the quiz and flashcard routes.

| Method | Endpoint | Description | Authentication |
|--------|----------|-------------|----------------|
| POST | `/quiz` | Generate multiple-choice questions from uploaded files | Bearer token |
| POST | `/flashcards` | Generate flashcards from uploaded files | Bearer token |
| POST | `/chat` | Start a tutor chat about an answered question in a submitted attempt | Bearer token (attempt owner) |
| GET | `/chat/:id` | Get a saved tutor chat | Bearer token (chat owner) |
| POST | `/chat/:id/messages` | Send a follow-up button or typed question | Bearer token (chat owner) |

#### Generate Questions or Flashcards Example

These requests use `multipart/form-data`:

```text
files        PDF or DOCX files (up to 5 files, 20 MB each)
count        1–20 questions, or 1–30 flashcards
difficulty   easy | medium | hard
focus        optional: factual, conceptual, procedural, metacognitive
note         optional, up to 150 characters
```

Each generated question includes a `sourceQuote` from the material and a suggested `timeLimitSeconds`.

#### Start Tutor Chat Example

```json
{
  "attemptId": "<attempt-id>",
  "questionId": "<question-id>"
}
```

The attempt must be submitted and the question answered. The first reply explains the correct answer.

#### Tutor Follow-Up Example

```json
{
  "mode": "question",
  "message": "Why is the stroma used instead of the thylakoid?"
}
```

Supported modes are `simpler`, `example`, `why-wrong`, `quiz-me`, and `question` (a typed message of up to 300 characters). Each chat allows 5 follow-ups.

### Live Match Routes

Base path:

```text
/api/live-matches
```

All live match routes require a Bearer token. Educators host matches from their published quizzes; students join with a 6-digit code. These routes return `ok: true` on success and `ok: false` with an `error` code on failure.

| Method | Endpoint | Description | Authentication |
|--------|----------|-------------|----------------|
| GET | `/hostable-quizzes` | Get the educator's published quizzes that can be hosted | Bearer token (educator) |
| POST | `/` | Create a match from a quiz (a join code is generated) | Bearer token (educator) |
| POST | `/join` | Join a match with its code | Bearer token |
| GET | `/:id` | Get the match and its players | Bearer token (host or player) |
| DELETE | `/:id/players/me` | Leave a match | Bearer token (player) |
| POST | `/:id/cancel` | Cancel a match | Bearer token (educator, host) |
| POST | `/:id/start` | Start the match | Bearer token (educator, host) |
| GET | `/:id/current-question` | Get the current question and the time left | Bearer token (host or player) |
| POST | `/:id/answers` | Answer the current question | Bearer token (student, player) |
| POST | `/:id/progress` | Move to the next question or finish the match | Bearer token (educator, host) |
| GET | `/:id/results` | Get the results (host: standings and votes per question; player: own points and rank) | Bearer token (host or player) |

#### Create Match Example

```json
{
  "quizId": "<quiz-id>"
}
```

#### Join Match Example

```json
{
  "code": "640271"
}
```

#### Answer Example

```json
{
  "questionId": "<question-id>",
  "optionIndex": 1
}
```

#### Progress Example

```json
{
  "action": "next",
  "questionIndex": 0
}
```

`action` is `next` or `finish`. Answers are accepted only before the question's time runs out.

### Support Ticket Routes

Base path:

```text
/api/tickets
```

| Method | Endpoint | Description | Authentication |
|--------|----------|-------------|----------------|
| POST | `/` | Submit a problem report | Bearer token |
| GET | `/` | Get all support tickets | Bearer token (admin) |
| DELETE | `/:id` | Delete a ticket | Bearer token (admin) |
| POST | `/:id/send-to-developer` | Forward a ticket to the developers | Bearer token (admin) |

#### Submit Ticket Example

```json
{
  "category": "Technical Problem",
  "subject": "Quiz timer skipped a question",
  "description": "The timer moved on before I picked an answer on question 3."
}
```

Categories are `Technical Problem`, `Account Problem`, `Content Problem`, and `Other`. The response includes the new ticket ID.

### Notification Routes

Base path:

```text
/api/notifications
```

| Method | Endpoint | Description | Authentication |
|--------|----------|-------------|----------------|
| GET | `/` | Get the user's notifications, newest first | Bearer token |
| DELETE | `/:id` | Dismiss a notification | Bearer token (recipient) |

### Advertisement Routes

Base paths:

```text
/api/admin/advertisements
/api/advertisements
```

| Method | Endpoint | Description | Authentication |
|--------|----------|-------------|----------------|
| GET | `/api/admin/advertisements` | Get all advertisements | Bearer token (admin) |
| POST | `/api/admin/advertisements` | Create an advertisement | Bearer token (admin) |
| PUT | `/api/admin/advertisements/:id/media` | Upload the advertisement image | Bearer token (admin) |
| PUT | `/api/admin/advertisements/:id/publish` | Show the advertisement on dashboards | Bearer token (admin) |
| GET | `/api/admin/advertisements/history` | Get the publishing history | Bearer token (admin) |
| DELETE | `/api/admin/advertisements/active` | Stop showing the current advertisement | Bearer token (admin) |
| DELETE | `/api/admin/advertisements/:id` | Delete an advertisement | Bearer token (admin) |
| GET | `/api/advertisements/active` | Get the advertisement currently shown | Bearer token |
| GET | `/api/advertisements/:id/media` | Get an advertisement image | Bearer token |

#### Create Advertisement Example

```json
{
  "title": "KFUPM Career Fair",
  "sponsor": "Career Center"
}
```

The image is uploaded as the raw request body with `Content-Type: image/png` or `image/jpeg` (up to 5 MB). An advertisement must have an image before it can be published.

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