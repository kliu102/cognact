/**
 * IndexedDB storage — persists tasks, notes, and artifacts in the browser.
 * Uses the `idb` library for a clean async API.
 */

import { openDB, type IDBPDatabase } from "idb";
import type { Task, Note, Artifact, UserContext } from "../core/types.js";

const DB_NAME = "cognact";
const DB_VERSION = 1;

type CognactDB = {
  tasks: {
    key: string;
    value: Task & { eventsJson?: string };
    indexes: { "by-userId": string };
  };
  notes: {
    key: string;
    value: Note & { taskId: string };
    indexes: { "by-taskId": string };
  };
  artifacts: {
    key: string;
    value: Artifact & { taskId: string };
    indexes: { "by-taskId": string };
  };
  contexts: {
    key: string;
    value: UserContext;
  };
};

let dbPromise: Promise<IDBPDatabase<CognactDB>> | null = null;

function getDB() {
  if (!dbPromise) {
    dbPromise = openDB<CognactDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        // Tasks store
        const taskStore = db.createObjectStore("tasks", { keyPath: "id" });
        taskStore.createIndex("by-userId", "userId");

        // Notes store
        const noteStore = db.createObjectStore("notes", { keyPath: "id" });
        noteStore.createIndex("by-taskId", "taskId");

        // Artifacts store
        const artifactStore = db.createObjectStore("artifacts", { keyPath: "id" });
        artifactStore.createIndex("by-taskId", "taskId");

        // User context store
        db.createObjectStore("contexts", { keyPath: "id" });
      },
    });
  }
  return dbPromise;
}

// -- Tasks --

export async function saveTask(task: Task, events?: unknown[]): Promise<void> {
  const db = await getDB();
  await db.put("tasks", {
    ...task,
    eventsJson: events ? JSON.stringify(events) : undefined,
  });
}

export async function getTask(id: string): Promise<(Task & { eventsJson?: string }) | undefined> {
  const db = await getDB();
  return db.get("tasks", id);
}

export async function listTasks(): Promise<Task[]> {
  const db = await getDB();
  const all = await db.getAll("tasks");
  return all.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export async function deleteTask(id: string): Promise<void> {
  const db = await getDB();
  await db.delete("tasks", id);
  // Also delete related notes and artifacts
  const tx = db.transaction(["notes", "artifacts"], "readwrite");
  const noteIndex = tx.objectStore("notes").index("by-taskId");
  const artIndex = tx.objectStore("artifacts").index("by-taskId");
  for (const note of await noteIndex.getAll(id)) {
    await tx.objectStore("notes").delete(note.id);
  }
  for (const art of await artIndex.getAll(id)) {
    await tx.objectStore("artifacts").delete(art.id);
  }
  await tx.done;
}

// -- Notes --

export async function saveNote(taskId: string, note: Note): Promise<void> {
  const db = await getDB();
  await db.put("notes", { ...note, taskId });
}

export async function getNotesByTask(taskId: string): Promise<Note[]> {
  const db = await getDB();
  return db.getAllFromIndex("notes", "by-taskId", taskId);
}

// -- Artifacts --

export async function saveArtifact(taskId: string, artifact: Artifact): Promise<void> {
  const db = await getDB();
  await db.put("artifacts", { ...artifact, taskId });
}

export async function getArtifactsByTask(taskId: string): Promise<Artifact[]> {
  const db = await getDB();
  return db.getAllFromIndex("artifacts", "by-taskId", taskId);
}

// -- User Contexts --

export async function saveContext(context: UserContext): Promise<void> {
  const db = await getDB();
  await db.put("contexts", context);
}

export async function listContexts(): Promise<UserContext[]> {
  const db = await getDB();
  return db.getAll("contexts");
}

export async function deleteContext(id: string): Promise<void> {
  const db = await getDB();
  await db.delete("contexts", id);
}
