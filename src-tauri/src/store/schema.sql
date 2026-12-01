CREATE TABLE IF NOT EXISTS clips (
    id           INTEGER PRIMARY KEY,
    kind         TEXT    NOT NULL,
    hash         BLOB    NOT NULL UNIQUE,
    preview      TEXT    NOT NULL,
    thumbnail    BLOB,
    source_app   TEXT,
    pinned       INTEGER NOT NULL DEFAULT 0,
    created_at   INTEGER NOT NULL,
    last_used_at INTEGER NOT NULL,
    size_bytes   INTEGER NOT NULL,
    -- Full text for search (the preview is cut at 200 characters).
    search_text  TEXT    NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS formats (
    clip_id INTEGER NOT NULL REFERENCES clips(id) ON DELETE CASCADE,
    mime    TEXT    NOT NULL,
    data    BLOB    NOT NULL,
    PRIMARY KEY (clip_id, mime)
);

CREATE VIRTUAL TABLE IF NOT EXISTS clips_search USING fts5(
    search_text, content = 'clips', content_rowid = 'id'
);

CREATE TRIGGER IF NOT EXISTS clips_search_ai AFTER INSERT ON clips BEGIN
    INSERT INTO clips_search(rowid, search_text) VALUES (new.id, new.search_text);
END;

CREATE TRIGGER IF NOT EXISTS clips_search_ad AFTER DELETE ON clips BEGIN
    INSERT INTO clips_search(clips_search, rowid, search_text) VALUES ('delete', old.id, old.search_text);
END;

CREATE TRIGGER IF NOT EXISTS clips_search_au AFTER UPDATE OF search_text ON clips BEGIN
    INSERT INTO clips_search(clips_search, rowid, search_text) VALUES ('delete', old.id, old.search_text);
    INSERT INTO clips_search(rowid, search_text) VALUES (new.id, new.search_text);
END;
