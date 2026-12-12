import {
  createClient,
  type RealtimeChannel,
  type SupabaseClient,
  type User,
} from '@supabase/supabase-js';
import type { BinaryFileData, BinaryFiles } from '@excalidraw/excalidraw/types';
import { restoreElements } from '@excalidraw/excalidraw';
import {
  ensureTiqalFrameZOrder,
  getTemplateBinaryFilesForElements,
} from '../templates/tiqalTemplate';
import type {
  NotebookCategory,
  NotebookFull,
  PageFormat,
} from '../types/notebook';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.trim() || '';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || '';
const ALLOWED_EMAIL = import.meta.env.VITE_ALLOWED_EMAIL?.trim().toLowerCase() || '';
const REQUIRE_AUTH_FLAG = import.meta.env.VITE_REQUIRE_AUTH?.trim().toLowerCase() === 'true';

const ASSETS_BUCKET = 'cuaderno-assets';

export const isSupabaseConfigured = Boolean(
  SUPABASE_URL &&
    SUPABASE_ANON_KEY &&
    !SUPABASE_URL.includes('tu-proyecto.supabase.co'),
);

/**
 * When true (requires Supabase configured + VITE_REQUIRE_AUTH=true),
 * the app displays a private single-user login screen before opening the workspace.
 */
export const isPrivateAuthRequired = isSupabaseConfigured && REQUIRE_AUTH_FLAG;

// Tracks already-synced BinaryFile IDs per user session so high-res screenshots
// are NOT re-uploaded on every Apple Pencil autosave.
const syncedFileCache = new Set<string>();

let clientInstance: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!clientInstance) {
    clientInstance = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
  }
  return clientInstance;
}

export async function getCurrentCloudUser(): Promise<User | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data } = await client.auth.getUser();
  return data.user ?? null;
}

export async function signInCloudUser(
  email: string,
  password: string,
): Promise<{ user: User | null; error: string | null }> {
  const client = getSupabaseClient();
  if (!client) {
    return { user: null, error: 'Supabase no está configurado en .env.' };
  }

  if (ALLOWED_EMAIL && email.trim().toLowerCase() !== ALLOWED_EMAIL) {
    return {
      user: null,
      error: 'Acceso privado restringido al correo autorizado en VITE_ALLOWED_EMAIL.',
    };
  }

  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) {
    return { user: null, error: error.message };
  }

  return { user: data.user, error: null };
}

export async function signOutCloudUser(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  await client.auth.signOut();
}

function isTemplateFile(fileId: string): boolean {
  return fileId.startsWith('tiqal-');
}

async function uploadMissingFilesToStorage(
  client: SupabaseClient,
  userId: string,
  files: BinaryFiles,
): Promise<void> {
  const entries = Object.entries(files).filter(([id]) => {
    if (isTemplateFile(id)) return false;
    return !syncedFileCache.has(`${userId}:${id}`);
  });
  if (entries.length === 0) return;

  await Promise.all(
    entries.map(async ([fileId, fileData]) => {
      const path = `${userId}/${fileId}.json`;
      const payload = new Blob([JSON.stringify(fileData)], {
        type: 'application/json',
      });
      const { error } = await client.storage.from(ASSETS_BUCKET).upload(path, payload, {
        upsert: true,
        contentType: 'application/json',
      });
      if (!error) {
        syncedFileCache.add(`${userId}:${fileId}`);
      } else {
        console.warn('[Cuaderno TiQAL] Storage upload warning:', fileId, error.message);
      }
    }),
  );
}

async function downloadFilesFromStorage(
  client: SupabaseClient,
  userId: string,
  fileIds: string[],
): Promise<BinaryFiles> {
  const userFileIds = fileIds.filter((id) => !isTemplateFile(id));
  if (userFileIds.length === 0) return {};

  const downloaded: BinaryFiles = {};
  await Promise.all(
    userFileIds.map(async (fileId) => {
      const path = `${userId}/${fileId}.json`;
      const { data, error } = await client.storage
        .from(ASSETS_BUCKET)
        .download(path);
      if (!error && data) {
        try {
          const parsed = JSON.parse(await data.text()) as BinaryFileData;
          if (parsed?.id && parsed?.dataURL) {
            downloaded[fileId] = parsed;
            syncedFileCache.add(`${userId}:${fileId}`);
          }
        } catch {
          // Ignore malformed asset payload
        }
      }
    }),
  );

  return downloaded;
}

interface RemoteNotebookRow {
  id: string;
  user_id: string;
  title: string;
  category: string;
  page_format: string;
  elements: unknown[];
  app_state: Record<string, unknown>;
  file_ids: string[];
  page_count: number;
  created_at: string;
  updated_at: string;
}

export async function pushNotebookToCloud(
  notebook: NotebookFull,
  userId: string,
): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;

  await uploadMissingFilesToStorage(client, userId, notebook.files);

  const fileIds = Object.keys(notebook.files).filter((id) => !isTemplateFile(id));

  const { error } = await client.from('notebooks').upsert(
    {
      id: notebook.meta.id,
      user_id: userId,
      title: notebook.meta.title,
      category: notebook.meta.category,
      page_format: notebook.meta.pageFormat,
      elements: notebook.elements,
      app_state: notebook.appState,
      file_ids: fileIds,
      page_count: notebook.meta.pageCount,
      created_at: new Date(notebook.meta.createdAt).toISOString(),
      updated_at: new Date(notebook.meta.updatedAt).toISOString(),
    },
    { onConflict: 'id' },
  );

  if (error) {
    throw new Error(`Error al sincronizar cuaderno: ${error.message}`);
  }
}

export async function deleteNotebookFromCloud(
  notebookId: string,
  userId: string,
): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;

  await client
    .from('notebooks')
    .delete()
    .eq('id', notebookId)
    .eq('user_id', userId);
}

async function mapRowToNotebook(
  client: SupabaseClient,
  userId: string,
  row: RemoteNotebookRow,
): Promise<NotebookFull> {
  const format = (row.page_format || 'A4') as PageFormat;
  const remoteFiles = await downloadFilesFromStorage(
    client,
    userId,
    row.file_ids ?? [],
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const restored = restoreElements((row.elements ?? []) as any, null, {
    repairBindings: false,
  });
  const elements = ensureTiqalFrameZOrder(restored);

  return {
    meta: {
      id: row.id,
      title: row.title,
      category: (row.category || 'Civil 3D') as NotebookCategory,
      pageFormat: format,
      pageCount: row.page_count || 1,
      createdAt: new Date(row.created_at).getTime(),
      updatedAt: new Date(row.updated_at).getTime(),
      syncedAt: Date.now(),
    },
    elements,
    appState: (row.app_state ?? {}) as NotebookFull['appState'],
    files: {
      ...remoteFiles,
      ...getTemplateBinaryFilesForElements(elements, format),
    },
  };
}

export async function fetchRemoteNotebookTimestamps(
  userId: string,
): Promise<Array<{ id: string; updatedAt: number }>> {
  const client = getSupabaseClient();
  if (!client) return [];

  const { data, error } = await client
    .from('notebooks')
    .select('id, updated_at')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });

  if (error || !data) return [];
  return data.map((row: { id: string; updated_at: string }) => ({
    id: row.id,
    updatedAt: new Date(row.updated_at).getTime(),
  }));
}

export async function fetchSingleRemoteNotebook(
  userId: string,
  notebookId: string,
): Promise<NotebookFull | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  const { data, error } = await client
    .from('notebooks')
    .select('*')
    .eq('user_id', userId)
    .eq('id', notebookId)
    .maybeSingle();

  if (error || !data) return null;
  return mapRowToNotebook(client, userId, data as RemoteNotebookRow);
}

export async function pullNotebooksFromCloud(
  userId: string,
): Promise<NotebookFull[]> {
  const client = getSupabaseClient();
  if (!client) return [];

  const { data, error } = await client
    .from('notebooks')
    .select('*')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });

  if (error || !data) {
    throw new Error(error?.message || 'No se pudieron descargar los cuadernos.');
  }

  return Promise.all(
    (data as RemoteNotebookRow[]).map((row) =>
      mapRowToNotebook(client, userId, row),
    ),
  );
}

export function subscribeToCloudNotebooks(
  userId: string,
  onNotebookUpdated: (notebook: NotebookFull) => void,
): (() => void) | null {
  const client = getSupabaseClient();
  if (!client) return null;

  const channel: RealtimeChannel = client
    .channel(`cuaderno-sync-${userId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'notebooks',
        filter: `user_id=eq.${userId}`,
      },
      async (payload) => {
        if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
          const row = payload.new as RemoteNotebookRow;
          const mapped = await mapRowToNotebook(client, userId, row);
          onNotebookUpdated(mapped);
        }
      },
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}
