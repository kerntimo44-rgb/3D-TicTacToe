import sqlite3

conn = sqlite3.connect("database.db")
cur = conn.cursor()

cur.execute("CREATE TABLE players (id INTEGER PRIMARY KEY, name TEXT, symbol TEXT, color TEXT)")
cur.execute("CREATE TABLE game_state (id INTEGER PRIMARY KEY, active_player_id INTEGER, popup_active BOOLEAN, winner_id INTEGER)")
cur.execute("CREATE TABLE board (id INTEGER PRIMARY KEY, x INTEGER, y INTEGER, z INTEGER, player_id INTEGER)")

cur.execute("INSERT INTO players VALUES (1, 'Spieler 1', 'X', '#0000FF')")
cur.execute("INSERT INTO players VALUES (2, 'Spieler 2', 'O', '#FF0000')")
cur.execute("INSERT INTO game_state VALUES (1, 1, 0, NULL)")

conn.commit()
conn.close()
