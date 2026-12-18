import { useEffect, useRef, useState } from 'react';
import { MessageCircle, Heart, Minus, Square, X, Send, User } from 'lucide-react';
import FaceIcon from './FaceIcon.jsx';

export default function ChatPanel({ messages, typing, mood, onSend, ui, setUi }) {
  const [text, setText] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    if (!ui.min) endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages, typing, ui.min]);

  const submit = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    onSend(text);
    setText('');
  };

  return (
    <article className={`panel chat ${ui.min ? 'min' : ''}`}>
      <div className="panel-head">
        <h3><MessageCircle size={24} fill="currentColor" /> Chat with Her <Heart size={18} /></h3>
        <div className="win-btns">
          <button onClick={() => setUi((u) => ({ ...u, min: !u.min }))} aria-label="Minimize chat"><Minus size={20} /></button>
          <button onClick={() => setUi((u) => ({ ...u, max: !u.max, min: false }))} aria-label="Maximize chat"><Square size={16} /></button>
          <button onClick={() => setUi((u) => ({ ...u, closed: true }))} aria-label="Close chat"><X size={22} /></button>
        </div>
      </div>

      {!ui.min && (
        <>
          <div className="messages" aria-live="polite">
            {messages.map((m) => (
              <div key={m.id} className={`msg ${m.from}`}>
                {m.from === 'avatar' && <FaceIcon mood={mood} size={50} />}
                <div className="bubble" dir="auto">{m.text}</div>
                {m.from === 'user' && <span className="user-dot"><User size={26} /></span>}
              </div>
            ))}
            {typing && (
              <div className="msg avatar">
                <FaceIcon mood={mood} size={50} />
                <div className="bubble typing"><i /><i /><i /></div>
              </div>
            )}
            <div ref={endRef} />
          </div>
          <form className="chat-form" onSubmit={submit}>
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Type a message… / اكتب رسالة"
              aria-label="Message"
              maxLength={400}
            />
            <button aria-label="Send message"><Send size={20} /></button>
          </form>
        </>
      )}
    </article>
  );
}
