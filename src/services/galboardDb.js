const DB_NAME = "galboard";
const DB_VERSION = 1;
const BOARDS = "boards";
const BLOCKS = "blocks";

function desktopDb() {
  return globalThis.galboardDesktopDb;
}

export class GalboardDB {
  constructor() {
    this.db = null;
  }

  async init() {
    if (desktopDb()) {
      await desktopDb().request("init");
      return true;
    }

    if (this.db) return this.db;

    this.db = await new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;

        if (!db.objectStoreNames.contains(BOARDS)) {
          db.createObjectStore(BOARDS, { keyPath: "id" });
        }

        if (!db.objectStoreNames.contains(BLOCKS)) {
          const blockStore = db.createObjectStore(BLOCKS, { keyPath: "id" });
          blockStore.createIndex("boardId", "boardId", { unique: false });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });

    return this.db;
  }

  async getBoards() {
    if (desktopDb()) {
      return desktopDb().request("getBoards");
    }

    return this.getAll(BOARDS);
  }

  async createBoard(name) {
    if (desktopDb()) {
      return desktopDb().request("createBoard", { name });
    }

    const now = Date.now();
    const board = {
      id: crypto.randomUUID(),
      name,
      createdAt: now,
      updatedAt: now,
      offset: { x: 0, y: 0 },
    };

    await this.put(BOARDS, board);
    return board;
  }

  async updateBoard(board) {
    if (desktopDb()) {
      return desktopDb().request("updateBoard", { board });
    }

    const updated = {
      ...board,
      updatedAt: Date.now(),
    };

    await this.put(BOARDS, updated);
    return updated;
  }

  async deleteBoard(boardId) {
    if (desktopDb()) {
      await desktopDb().request("deleteBoard", { boardId });
      return;
    }

    await this.transaction([BOARDS, BLOCKS], "readwrite", (stores) => {
      stores[BOARDS].delete(boardId);
      const index = stores[BLOCKS].index("boardId");
      const request = index.openCursor(IDBKeyRange.only(boardId));

      request.onsuccess = () => {
        const cursor = request.result;

        if (!cursor) return;

        cursor.delete();
        cursor.continue();
      };
    });
  }

  async getBlocks(boardId) {
    if (desktopDb()) {
      return desktopDb().request("getBlocks", { boardId });
    }

    const db = await this.init();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(BLOCKS, "readonly");
      const request = transaction
        .objectStore(BLOCKS)
        .index("boardId")
        .getAll(boardId);

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async createBlock(block) {
    if (desktopDb()) {
      return desktopDb().request("createBlock", { block });
    }

    const now = Date.now();
    const created = {
      ...block,
      createdAt: block.createdAt ?? now,
      updatedAt: block.updatedAt ?? now,
    };

    await this.put(BLOCKS, created);
    return created;
  }

  async updateBlock(block) {
    if (desktopDb()) {
      return desktopDb().request("updateBlock", { block });
    }

    const updated = {
      ...block,
      updatedAt: Date.now(),
    };

    await this.put(BLOCKS, updated);
    return updated;
  }

  async updateBlocks(blocks) {
    if (desktopDb()) {
      await desktopDb().request("updateBlocks", { blocks });
      return;
    }

    await this.transaction([BLOCKS], "readwrite", (stores) => {
      blocks.forEach((block) => {
        stores[BLOCKS].put({
          ...block,
          updatedAt: Date.now(),
        });
      });
    });
  }

  async deleteBlocks(blockIds) {
    if (desktopDb()) {
      await desktopDb().request("deleteBlocks", { blockIds });
      return;
    }

    await this.transaction([BLOCKS], "readwrite", (stores) => {
      blockIds.forEach((id) => stores[BLOCKS].delete(id));
    });
  }

  async clearBoard(boardId) {
    if (desktopDb()) {
      await desktopDb().request("clearBoard", { boardId });
      return;
    }

    await this.transaction([BLOCKS], "readwrite", (stores) => {
      const index = stores[BLOCKS].index("boardId");
      const request = index.openCursor(IDBKeyRange.only(boardId));

      request.onsuccess = () => {
        const cursor = request.result;

        if (!cursor) return;

        cursor.delete();
        cursor.continue();
      };
    });
  }

  async getAll(storeName) {
    const db = await this.init();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, "readonly");
      const request = transaction.objectStore(storeName).getAll();

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async put(storeName, value) {
    await this.transaction([storeName], "readwrite", (stores) => {
      stores[storeName].put(value);
    });
  }

  async transaction(storeNames, mode, run) {
    const db = await this.init();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeNames, mode);
      const stores = Object.fromEntries(
        storeNames.map((name) => [name, transaction.objectStore(name)])
      );

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);

      run(stores);
    });
  }
}

export const galboardDb = new GalboardDB();
