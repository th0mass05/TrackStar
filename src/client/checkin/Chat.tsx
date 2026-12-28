import { useState } from 'react';

interface Message {
  id: string;
  text: string;
}

const keyFor = (date: string) => `trackstar-chat-${date}`;

function read(date: string): Message[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(keyFor(date)) ?? '[]');
    return Array.isArray(saved) ? (saved as Message[]) : [];
  } catch {
    return [];
  }
}

/**
 * Temporary: there is no model behind this yet. Messages stay on this device
 * and nothing is logged from them. When a model is connected, `send` should call
 * a server function, because an API key must never reach the browser.
 */
export function Chat({ date }: { date: string }) {
  const [messages, setMessages] = useState(() => read(date));
  const [draft, setDraft] = useState('');
  const [failed, setFailed] = useState(false);

  function store(next: Message[]): boolean {
    try {
      if (next.length > 0) localStorage.setItem(keyFor(date), JSON.stringify(next));
      else localStorage.removeItem(keyFor(date));
    } catch {
      setFailed(true);
      return false;
    }
    setFailed(false);
    setMessages(next);
    return true;
  }
  function send() {
    const text = draft.trim();
    if (text && store([...messages, { id: crypto.randomUUID(), text }])) setDraft('');
  }

  return (
    <section className="chat" aria-label="Chat">
      {messages.length > 0 && (
        <ol aria-label="Your messages">
          {messages.map((message) => (
            <li key={message.id}>
              <p>{message.text}</p>
              <button
                type="button"
                className="quiet"
                aria-label={`Delete message: ${message.text}`}
                onClick={() => store(messages.filter((m) => m.id !== message.id))}
              >
                Delete
              </button>
            </li>
          ))}
        </ol>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <textarea
          aria-label="Message"
          aria-describedby="chat-note"
          rows={1}
          placeholder="Message"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            // On a touch keyboard, Enter starts a new line.
            const enter = event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing;
            if (enter && matchMedia('(pointer: fine)').matches) {
              event.preventDefault();
              send();
            }
          }}
        />
        <button type="submit" className="primary" disabled={!draft.trim()}>Send</button>
      </form>
      <p id="chat-note" className="muted">Not connected yet, so nothing here is logged.</p>
      {failed && <p role="alert" className="error">Couldn’t keep that message. This browser’s storage is full or turned off.</p>}
    </section>
  );
}
