import React from "react";
import ReactDOM from "react-dom/client";

import Login from "./pages/Login";
import Survey from "./pages/Survey";
import Dashboard from "./pages/Dashboard";

import "./styles.css";

const path = window.location.pathname;

ReactDOM.createRoot(
  document.getElementById("root") as HTMLElement
).render(
  <React.StrictMode>
    {path.startsWith("/dashboard") ? (
      <Dashboard />
    ) : path.startsWith("/survey") ? (
      <Survey />
    ) : (
      <Login />
    )}
  </React.StrictMode>
);