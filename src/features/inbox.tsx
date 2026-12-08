"use client";

import { ArrowLeft, FileImage, ImageIcon, Instagram, Package, Send, Sparkles, StickyNote, UserRound } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Badge, Button, Card, Empty, Input, Modal, Select } from "@/components/ui/primitives";
import { modes, type Conversation, type ConversationMode } from "@/lib/crm/domain";
import { mockInbox, sampleCatalogues } from "@/lib/crm/mock";
import { useDemoStore } from "./demo-store";
import { Avatar, PageHead } from "./shared";

export function Inbox({ initialThread }: { initialThread?: string }) {
  const { conversations, setConversations } = useDemoStore();
  const activeThread = conversations.find(item => item.id === initialThread);
  const id = activeThread?.id ?? conversations[0]?.id;
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All modes");
  const view = activeThread ? "thread" : "list";
  const [message, setMessage] = useState("");
  const [note, setNote] = useState("");
  const [dialog, setDialog] = useState<"catalogue" | "notes" | "profile" | "attachment" | null>(null);
  const [attachment, setAttachment] = useState("");
  const thread = conversations.find(item => item.id === id);
  const filtered = conversations.filter(item => (
    filter === "All modes" || filter === "Unread" && item.unread > 0 || item.mode === filter
  ) && [item.name, item.handle, item.product, item.language].join(" ").toLowerCase().includes(query.toLowerCase().trim()));

  function update(threadId: string, apply: (thread: Conversation) => Conversation) {
    setConversations(items => items.map(item => item.id === threadId ? apply(item) : item));
  }
  function select(threadId: string) {
    setMessage("");
    setNote("");
    update(threadId, item => ({ ...item, unread: 0 }));
  }

  function customer(item: Conversation) {
    return <div className="stack"><div className="row"><Avatar name={item.name} /><div><h3>{item.name}</h3><p className="muted small">{item.handle}</p></div></div>
      <dl className="detail-list">{[
        ["Contact", item.contact], ["Language", item.language], ["Product interest", item.product],
        ["Lead score", item.score + " / 100"], ["Purchase intent", item.intent], ["Requirements", item.requirements],
        ["Assigned to", item.assignee],
      ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <div><h3>Conversation summary</h3><p className="muted">{item.summary}</p></div></div>;
  }

  return <>
    <PageHead title="Live Inbox" description="Review enquiries and rehearse replies with sample Instagram conversations."><Badge tone="violet">Mock inbox</Badge></PageHead>
    <Card className={`inbox-layout phone-${view}`}>
      <div className="inbox-list">
        <div className="stack inbox-controls"><Input aria-label="Search conversations" placeholder="Search conversations…" value={query} onChange={e => setQuery(e.target.value)} />
          <Select label="Conversation filter" value={filter} onChange={setFilter} options={["All modes", "Unread", ...modes]} /></div>
        {filtered.map(item => <Link key={item.id} href={"/inbox?thread=" + item.id} scroll={false} className={`thread-row ${id === item.id ? "selected" : ""}`} aria-current={activeThread?.id === item.id ? "page" : undefined} onClick={() => select(item.id)}>
          <Avatar name={item.name} /><span className="thread-copy"><strong>{item.name}</strong><small>{item.messages.at(-1)?.text || item.messages.at(-1)?.attachment}</small>
            <Badge tone={item.mode === "Human Manual" ? "amber" : "violet"}>{item.mode}</Badge></span>
          <span className="thread-meta"><small>{item.activity}</small>{item.unread > 0 && <b aria-label={item.unread + " unread"}>{item.unread}</b>}</span>
        </Link>)}
        {!filtered.length && <Empty title="No conversations found" description="Try changing your search or filter." />}
      </div>
      {thread && <>
        <div className="inbox-thread">
          <div className="thread-head">
            <Link href="/inbox" scroll={false} className="button ghost back-to-list" aria-label="Back to conversations"><ArrowLeft size={17} /></Link>
            <Avatar name={thread.name} /><div className="thread-person"><strong>{thread.name}</strong><small><Instagram size={12} /> {thread.handle}</small></div>
            <Select label="Conversation mode" value={thread.mode} onChange={value => update(thread.id, current => ({ ...current, mode: value as ConversationMode }))} options={modes} />
            <Button className="profile-toggle" variant="ghost" aria-label="Customer profile" onClick={() => setDialog("profile")}><UserRound size={16} /></Button>
          </div>
          <div className="messages" aria-label="Conversation messages" role="log">
            {thread.messages.map(item => <div key={item.id} className={`message ${item.direction}`}>
              <div className="bubble">{item.text && <p>{item.text}</p>}{item.attachment && <button className="attachment" onClick={() => {
                setAttachment(item.attachment ?? ""); setDialog("attachment");
              }}><FileImage size={15} />{item.attachment}</button>}</div><small>{item.time}{item.time === "Just now" && " · Demo only"}</small>
            </div>)}
          </div>
          <div className="composer">
            {thread.mode !== "Human Manual" && <div className="draft-preview"><div className="row"><Sparkles size={15} /><strong>Sample AI draft</strong></div><p>{thread.draft}</p>
              <Button onClick={() => { setMessage(thread.draft); toast.info("Sample draft copied to composer."); }}>Use draft</Button></div>}
            <form className="stack" onSubmit={event => {
              event.preventDefault();
              if (!message.trim()) return;
              update(thread.id, current => mockInbox.recordReply(current, message));
              setMessage("");
              toast.success("Demo reply added to the thread.");
            }}>
              <textarea className="field" aria-label="Message composer" placeholder="Write a demo reply…" maxLength={1000} value={message} onChange={event => setMessage(event.target.value)} />
              <div className="composer-actions">
                <Button variant="ghost" onClick={() => setDialog("catalogue")}><Package size={15} /> Catalogue</Button>
                <Button variant="ghost" onClick={() => setDialog("notes")}><StickyNote size={15} /> Notes</Button>
                <Button variant="primary" type="submit" disabled={!message.trim()}><Send size={14} /> Add demo reply</Button>
              </div>
            </form>
          </div>
        </div>
        <aside className="inbox-profile"><h2>Customer profile</h2>{customer(thread)}</aside>
      </>}
    </Card>
    {thread && <Modal open={dialog !== null} onOpenChange={open => { if (!open) setDialog(null); }}
      title={dialog === "notes" ? "Internal notes" : dialog === "profile" ? "Customer profile" : dialog === "attachment" ? "Attachment preview" : "Share a demo catalogue"}
      description="Changes stay in this local demo session.">
      {dialog === "profile" && customer(thread)}
      {dialog === "catalogue" && <div className="stack">{sampleCatalogues.map(item => <Button key={item.id} onClick={() => {
        update(thread.id, current => mockInbox.recordReply(current, "", item.name));
        setDialog(null); toast.success("Demo catalogue added to the thread.");
      }}>{item.name}</Button>)}</div>}
      {dialog === "attachment" && <div className="attachment-preview"><ImageIcon size={48} /><strong>{attachment}</strong><p>Sample attachment placeholder</p></div>}
      {dialog === "notes" && <form className="stack" onSubmit={event => {
        event.preventDefault(); if (!note.trim()) return;
        update(thread.id, current => ({ ...current, notes: [...current.notes, note.trim()] }));
        setNote(""); toast.success("Internal note added.");
      }}>
        {thread.notes.length ? <ul className="stack">{thread.notes.map((item, index) => <li key={index}>{item}</li>)}</ul> : <p className="muted">This conversation has no notes.</p>}
        <Input aria-label="Internal note" placeholder="Add a note…" value={note} maxLength={500} onChange={e => setNote(e.target.value)} />
        <Button type="submit" disabled={!note.trim()}>Add note</Button>
      </form>}
    </Modal>}
  </>;
}
