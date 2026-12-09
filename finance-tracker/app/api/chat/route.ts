// Backend for the AI Chatbot.
// Gets the user's question, asks Gemini AI, and sends back the answer.

import { sampleTransactions } from "../data/sampleTransactions";

export async function POST(request: Request) {
  const body = await request.json();

  // turn the last few chat messages into text so the AI remembers what we talked about
  let history = "";
  if (body.history) {
    for (let i = 0; i < body.history.length; i++) {
      const message = body.history[i];
      history = history + message.sender + ": " + message.text + "\n";
    }
  }

  // the message we send to the AI
  const prompt =
    "You are a financial advisor in a Finance Tracker app. Give short and simple advice (under 120 words). " +
    "Write in plain text without markdown symbols like ** or #. " +
    "If the question is not about money, politely say you can only help with finances. " +
    "These are the user's transactions: " + JSON.stringify(sampleTransactions) +
    "\n\nConversation so far:\n" + history +
    "\nThe user's new question is: " + body.question;

  try {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    console.log("Key loaded?", Boolean(apiKey), "Starts with:", apiKey?.slice(0, 4), "Length:", apiKey?.length);

    if (!apiKey) {
      return Response.json({ answer: "Server error: GEMINI_API_KEY is not loaded from .env.local" });
    }

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": "" + apiKey,
        },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
        signal: AbortSignal.timeout(60000), // stop waiting after 60 seconds
      }
    );

    const data = await response.json();
    console.log("Gemini response:", JSON.stringify(data)); // shows what Gemini sent back (helps find errors)

    // Gemini sent an error (for example "high demand") -> show it in the chat
    if (data.error) {
      return Response.json({ answer: "Sorry, the AI is busy right now. Please try again in a minute. (" + data.error.message + ")" });
    }

    const answer = data.candidates[0].content.parts[0].text;

    return Response.json({ answer: answer });
  } catch (error) {
    console.log("Error:", error);
    return Response.json({ answer: "Sorry, the AI is not available right now." });
  }
}