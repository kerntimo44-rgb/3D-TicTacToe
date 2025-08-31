from flask import Flask, render_template, request, jsonify
import sqlite3
import random

app = Flask(__name__)

DB = "database.db"

def query_db(query, args=(), one=False):
    with sqlite3.connect(DB) as conn:
        cur = conn.cursor()
        cur.execute(query, args)
        rv = cur.fetchall()
        conn.commit()
        return (rv[0] if rv else None) if one else rv

def check_winner():
    board = query_db("SELECT x, y, z, player_id FROM board")
    positions = {(x, y, z): pid for x, y, z, pid in board}

    lines = []

    # Gerade Linien entlang der Achsen
    for i in range(3):
        for j in range(3):
            lines += [
                [(i, j, k) for k in range(3)],
                [(i, k, j) for k in range(3)],
                [(k, i, j) for k in range(3)]
            ]

    # Diagonalen in Ebenen
    for i in range(3):
        lines += [
            [(i, k, k) for k in range(3)],
            [(i, k, 2 - k) for k in range(3)],
            [(k, i, k) for k in range(3)],
            [(k, i, 2 - k) for k in range(3)],
            [(k, k, i) for k in range(3)],
            [(k, 2 - k, i) for k in range(3)]
        ]

    # Raumdiagonalen
    lines += [
        [(k, k, k) for k in range(3)],
        [(k, k, 2 - k) for k in range(3)],
        [(k, 2 - k, k) for k in range(3)],
        [(2 - k, k, k) for k in range(3)]
    ]

    for line in lines:
        player_ids = [positions.get(pos) for pos in line]
        if player_ids[0] and all(pid == player_ids[0] for pid in player_ids):
            return player_ids[0]

    return None

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/state')
def get_state():
    players = query_db("SELECT * FROM players")
    board = query_db("SELECT x, y, z, player_id FROM board")
    game = query_db("SELECT * FROM game_state", one=True)
    return jsonify({
        "players": players,
        "board": board,
        "active_player": game[1],
        "popup_active": bool(game[2]),
        "winner": game[3]
    })

@app.route('/api/place', methods=['POST'])
def place():
    data = request.json
    x, y, z = data['x'], data['y'], data['z']
    player_id = data['player_id']

    existing = query_db("SELECT * FROM board WHERE x = ? AND y = ? AND z = ?", (x, y, z), one=True)
    if existing:
        return jsonify(success=False, message="Feld bereits besetzt"), 400

    query_db("INSERT INTO board (x, y, z, player_id) VALUES (?, ?, ?, ?)", (x, y, z, player_id))

    winner = check_winner()
    if winner:
        query_db("UPDATE game_state SET winner_id = ?, popup_active = 1", (winner,))
    else:
        next_player = 2 if player_id == 1 else 1
        query_db("UPDATE game_state SET active_player_id = ?", (next_player,))

    return jsonify(success=True)

@app.route('/api/reset', methods=['POST'])
def reset():
    query_db("DELETE FROM board")

    # Spieler auslesen und zufällig einen auswählen
    players = query_db("SELECT id FROM players")
    player_ids = [p[0] for p in players]
    random_player = random.choice(player_ids)

    # Spielstatus zurücksetzen und neuen Startspieler setzen
    query_db("UPDATE game_state SET popup_active = 0, winner_id = NULL, active_player_id = ?", (random_player,))
    return jsonify(success=True)

@app.route('/api/player/<int:player_id>/name', methods=['POST'])
def update_name(player_id):
    name = request.json['name']
    query_db("UPDATE players SET name = ? WHERE id = ?", (name, player_id))
    return jsonify(success=True)

@app.route('/api/player/<int:player_id>/color', methods=['POST'])
def update_color(player_id):
    color = request.json['color']
    query_db("UPDATE players SET color = ? WHERE id = ?", (color, player_id))
    return jsonify(success=True)

@app.route('/api/reset-board', methods=['POST'])
def reset_board_only():
    query_db("DELETE FROM board")
    return jsonify(success=True)

# 🚀 Server starten
if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
