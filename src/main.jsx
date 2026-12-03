import { BrowserRouter } from 'react-router-dom'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { AuthProvider } from './lib/auth'
import { MessagesProvider } from './lib/messagesContext'

// AuthProvider (AUTH-04) keeps track of who is signed in for the whole app.
// It sits inside BrowserRouter and around App, so every page can call useSession().
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        {/* MessagesProvider (MSG-04/05) shares your chats with the dock, /messages, and the nav. */}
        <MessagesProvider>
          <App />
        </MessagesProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
