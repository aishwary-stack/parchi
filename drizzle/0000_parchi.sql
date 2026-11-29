CREATE TABLE shops(id TEXT PRIMARY KEY, owner TEXT UNIQUE NOT NULL, preferences TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE stations(id TEXT PRIMARY KEY, shop TEXT NOT NULL, name TEXT NOT NULL, lang TEXT NOT NULL, token TEXT UNIQUE, invite TEXT UNIQUE, expires INTEGER);
--> statement-breakpoint
CREATE TABLE orders(id TEXT PRIMARY KEY, shop TEXT NOT NULL, station TEXT NOT NULL, payload TEXT NOT NULL, sent INTEGER NOT NULL, ack INTEGER, audit TEXT);
