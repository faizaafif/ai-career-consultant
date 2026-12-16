# AI Career Consultant

## Project Overview

The AI Career Consultant is a full-stack application designed to provide personalized career recommendations based on a user's background, skills, interests, personality, and constraints. It leverages an AI service to process user input and generate suitable career paths and next steps.

## Features

-   **Interactive Consultation:** Guides users through a series of questions about their profile.
-   **Personalized Recommendations:** Provides career path suggestions tailored to individual user data.
-   **Detailed Analysis:** Offers insights into how recommendations are formed based on various factors.
-   **Actionable Next Steps:** Suggests practical steps for users to pursue their recommended careers.
-   **Responsive User Interface:** A modern and accessible design that works across different devices.

## Technologies Used

This project is composed of three main services: a Frontend, a Backend API, and an AI Service.

### Frontend
-   **Angular**: A platform and framework for building single-page client applications using HTML and TypeScript.

### Backend (Node.js API)
-   **Node.js**: A JavaScript runtime built on Chrome's V8 JavaScript engine.
-   **Express.js**: A fast, unopinionated, minimalist web framework for Node.js.

### AI Service (Python)
-   **Python**: A high-level, interpreted programming language.
-   **FastAPI**: A modern, fast (high-performance) web framework for building APIs with Python 3.7+ based on standard Python type hints.
-   **uvicorn**: An ASGI web server implementation for Python.

## Folder Structure

The project is organized into the following main directories:

-   `ai-service/`: Contains the Python-based AI service with its models, schemas, and service logic.
-   `backend/`: Contains the Node.js Express.js backend API with its controllers and routes.
-   `frontend/`: Contains the Angular client application.

## Getting Started

### Prerequisites

-   **Node.js 20.12+** (current LTS recommended) and npm
-   **Python 3.9+**
-   **A Gemini API key**: create one at [Google AI Studio](https://aistudio.google.com/apikey)
-   **MongoDB** (optional): only needed to save consultation history. A free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster works and uses no memory on your machine.

You do not need to install the Angular CLI globally.

### 1. One-time setup

From the project root:

```bash
npm run setup
```

This creates the Python virtualenv (`ai-service/venv`), installs the dependencies of all three services, and creates `.env` from [`.env.example`](.env.example). It is safe to run again.

Then open `.env` and set your key:

```
GEMINI_API_KEY=your-key-here
```

Every other setting is optional and documented in `.env.example`: model, MongoDB connection string, and ports.

### 2. Run

```bash
npm run dev
```

This starts all three services in one terminal, with each line labelled `[ai]`, `[api]` or `[web]`. Open **http://localhost:4200**. Press `Ctrl+C` to stop everything.

| Service    | Default URL           | Setting           |
| ---------- | --------------------- | ----------------- |
| Frontend   | http://localhost:4200 | `FRONTEND_PORT`   |
| Backend    | http://localhost:5000 | `BACKEND_PORT`    |
| AI service | http://localhost:8000 | `AI_SERVICE_PORT` |

`npm run dev` checks that these ports are free first. If one is taken (for example, the app is already running in another terminal), it stops and tells you which.

To run a single service, use `npm run dev:ai`, `npm run dev:api` or `npm run dev:web`. That saves memory when you are only working on one part.

### How the services connect

The Angular dev server forwards `/api` requests to the backend ([`frontend/proxy.conf.js`](frontend/proxy.conf.js)), and the backend forwards them to the AI service. All three read the same root `.env`.

### Running the services by hand

If you prefer separate terminals, run these after `npm run setup`:

```bash
# Terminal 1: AI service
cd ai-service
venv\Scripts\activate          # macOS/Linux: source venv/bin/activate
uvicorn main:app --reload --reload-exclude venv --port 8000

# Terminal 2: backend
cd backend
npm run dev

# Terminal 3: frontend
cd frontend
npm start
```

### Troubleshooting

-   **"AI service is not configured (GEMINI_API_KEY is missing)"**: set `GEMINI_API_KEY` in `.env` and restart.
-   **"The AI service rejected the request"**: the key is invalid, or the model is not available to it. Try another `GEMINI_MODEL`.
-   **`ng` is not recognized**: use `npm start` (or `npx ng serve`) inside `frontend/`, which uses the project's own Angular CLI.
-   **"Cannot start: some ports are taken"**: stop the other copy of the app, or change the ports in `.env`.

## Usage

1.  Start the app with `npm run dev` and open http://localhost:4200.
2.  Answer the questions about your background, skills, interests, personality, and constraints.
3.  Review your answers and run the analysis to get career recommendations, alternatives, and a learning roadmap.
4.  Ask the consultant follow-up questions in the chat on the results page.

## Contributing

Please contact the project maintainer for contribution guidelines.

## License

MIT © [Faiza](https://github.com/faizaafif/ai-career-consultant/blob/master/LICENSE) 
