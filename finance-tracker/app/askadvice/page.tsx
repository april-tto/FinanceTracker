"use client"; // needed because this page uses useState (it runs in the browser)

import { useState, useEffect, useRef } from "react";
import "./askadvice.css";

export default function AskAdvice() {
  // list of all messages in the chat
  const [messages, setMessages] = useState([
    { sender: "bot", text: "Hi! I'm your AI finance assistant. Ask me anything about your money." },
  ]);

  // what the user is typing in the input box
  const [input, setInput] = useState("");

  // true while we wait for the answer
  const [loading, setLoading] = useState(false);

  // points to an empty div at the bottom of the chat box
  const bottomOfChat = useRef<HTMLDivElement>(null);

  // every time a new message appears, scroll down to the newest one
  useEffect(() => {
    bottomOfChat.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // runs when the user clicks Send (or a question button)
  async function sendMessage(question: string) {
    // don't send empty messages or a new question while waiting for an answer
    if (question.trim() === "" || loading) {
      return;
    }

    // show the user's message in the chat
    const newMessages = [...messages, { sender: "user", text: question }];
    setMessages(newMessages);
    setInput("");
    setLoading(true);

    try {
      // send the question to our backend (app/api/chat/route.ts)
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // also send the last 6 messages so the bot remembers the conversation
        body: JSON.stringify({ question: question, history: messages.slice(-6) }),
      });
      const data = await response.json();

      // show the bot's answer in the chat
      setMessages([...newMessages, { sender: "bot", text: data.answer }]);
    } catch (error) {
      // if something goes wrong, show a message instead of staying on "Thinking..."
      setMessages([...newMessages, { sender: "bot", text: "Something went wrong, please try again." }]);
    }

    setLoading(false);
  }

  return (
    <div className="chat-page">
      <h1>Ask Advice - AI Chatbot</h1>

      {/* chat messages */}
      <div className="chat-box">
        {messages.map((message, index) => (
          <div key={index} className={message.sender === "user" ? "message user-message" : "message bot-message"}>
            {message.text}
          </div>
        ))}

        {loading && <div className="message bot-message">Thinking...</div>}

        <div ref={bottomOfChat}></div>
      </div>

      {/* example questions */}
      <div className="suggestions">
        <button onClick={() => sendMessage("How much did I spend?")} disabled={loading}>How much did I spend?</button>
        <button onClick={() => sendMessage("How much should I save?")} disabled={loading}>How much should I save?</button>
        <button onClick={() => sendMessage("Are my subscriptions too much?")} disabled={loading}>Are my subscriptions too much?</button>
        <button onClick={() => sendMessage("Make me a budget")} disabled={loading}>Make me a budget</button>
      </div>

      {/* input box and send button (a form so pressing Enter also sends) */}
      <form
        className="chat-form"
        onSubmit={(e) => {
          e.preventDefault(); // stop the page from reloading
          sendMessage(input);
        }}
      >
        <input
          type="text"
          placeholder="Type your question..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button type="submit" disabled={loading}>Send</button>
        <button
          type="button"
          onClick={() => setMessages([{ sender: "bot", text: "Hi! I'm your AI finance assistant. Ask me anything about your money." }])}
        >
          Clear chat
        </button>
      </form>
    </div>
  );
}