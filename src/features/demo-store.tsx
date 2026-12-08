"use client";

import { createContext, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { sampleConversations, sampleLeads, sampleProducts } from "@/lib/crm/mock";
import type { DemoTask } from "./crm-followups";
import type { Conversation, Lead, Product } from "@/lib/crm/domain";

type State = {
  conversations: Conversation[]; setConversations: Dispatch<SetStateAction<Conversation[]>>;
  leads: Lead[]; setLeads: Dispatch<SetStateAction<Lead[]>>;
  tasks: DemoTask[]; setTasks: Dispatch<SetStateAction<DemoTask[]>>;
  products: Product[]; setProducts: Dispatch<SetStateAction<Product[]>>;
};

const Store = createContext<State | null>(null);

export function DemoStore({ children }: { children: ReactNode }) {
  const [conversations, setConversations] = useState(sampleConversations);
  const [leads, setLeads] = useState(sampleLeads);
  const [products, setProducts] = useState(sampleProducts);
  const [tasks, setTasks] = useState<DemoTask[]>([]);
  return <Store.Provider value={{ conversations, setConversations, leads, setLeads, products, setProducts, tasks, setTasks }}>{children}</Store.Provider>;
}
export function useDemoStore() {
  const store = useContext(Store);
  if (!store) throw Error("Demo data is unavailable");
  return store;
}
