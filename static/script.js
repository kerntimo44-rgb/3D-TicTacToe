let currentEditPlayer = null;
let scene, camera, renderer, cubeGroup;

// Initialisierung der 3D-Ansicht
initThreeJS();

// Polling alle 1 Sekunden
setInterval(fetchState, 1000);
fetchState();

// Spielzustand abrufen und UI aktualisieren
function fetchState() {
  fetch('/api/state')
    .then(res => res.json())
    .then(data => {
      // Aktiver Spieler mit Namen anzeigen
      const activePlayer = data.players.find(p => p[0] === data.active_player);
      document.getElementById("active-player").innerText = "Aktiver Spieler: " + activePlayer[1];

      // Spielerinformationen aktualisieren
      data.players.forEach(player => {
        const id = player[0];
        const name = player[1];
        const symbol = player[2];
        const color = player[3];

        const playerDiv = document.getElementById(`player${id}`);
        playerDiv.querySelector("h2").innerHTML = `${name}: <span class="symbol" id="symbol${id}" style="color:${color}">${symbol}</span>`;
      });

      // Popup bei Gewinn anzeigen
      if (data.popup_active) {
        document.getElementById("popup").classList.remove("hidden");
        const winner = data.players.find(p => p[0] === data.winner);
        document.getElementById("winner-message").innerText = `${winner[1]} hat gewonnen!`;
      } else {
        document.getElementById("popup").classList.add("hidden");
      }

      // Spielfeld aktualisieren
      updateBoard(data.board, data.players);
      updateThreeJS(data.board, data.players);
    });
}

// 2D-Ebenen aktualisieren
function updateBoard(boardData, players) {
  const grids = document.querySelectorAll(".grid");
  grids.forEach(grid => {
    grid.innerHTML = "";
    for (let y = 0; y < 3; y++) {
      for (let x = 0; x < 3; x++) {
        const cell = document.createElement("div");
        cell.dataset.x = x;
        cell.dataset.y = y;
        cell.dataset.z = grid.dataset.layer;

        const match = boardData.find(p => p[0] == x && p[1] == y && p[2] == grid.dataset.layer);
        if (match) {
          const playerId = match[3];
          const player = players.find(p => p[0] === playerId);
          cell.innerText = player[2];
          cell.style.color = player[3];
        }

        cell.onclick = () => placeStone(x, y, parseInt(grid.dataset.layer));
        grid.appendChild(cell);
      }
    }
  });
}

// Spielstein setzen
function placeStone(x, y, z) {
  fetch('/api/state')
    .then(res => res.json())
    .then(data => {
      fetch('/api/place', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ x, y, z, player_id: data.active_player })
      }).then(fetchState);
    });
}

// Spiel komplett zurücksetzen
function resetGame() {
  fetch('/api/reset', { method: 'POST' }).then(fetchState);
}

// Nur Spielfeld zurücksetzen
function resetBoardOnly() {
  fetch('/api/reset-board', { method: 'POST' }).then(fetchState);
}

// Name ändern
function changeName(playerId) {
  currentEditPlayer = playerId;
  document.getElementById("new-name").value = "";
  document.getElementById("name-popup").classList.remove("hidden");
}

function saveName() {
  const name = document.getElementById("new-name").value;
  fetch(`/api/player/${currentEditPlayer}/name`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name })
  }).then(() => {
    closePopup('name-popup');
    fetchState();
  });
}

// Farbe ändern
function changeColor(playerId) {
  currentEditPlayer = playerId;
  document.getElementById("new-color").value = "#000000";
  document.getElementById("color-popup").classList.remove("hidden");
}

function saveColor() {
  const color = document.getElementById("new-color").value;
  fetch(`/api/player/${currentEditPlayer}/color`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ color })
  }).then(() => {
    closePopup('color-popup');
    fetchState();
  });
}

// Popup schließen
function closePopup(id) {
  document.getElementById(id).classList.add("hidden");
}

// Three.js initialisieren
function initThreeJS() {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(50, 1, 0.1, 1000);
  camera.position.set(4, 3, 4);
  camera.lookAt(0, 0, 0);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(600, 600);
  renderer.setClearColor(0xffffff);
  document.getElementById("threejs-cube").appendChild(renderer.domElement);

  const light = new THREE.AmbientLight(0xffffff);
  scene.add(light);

  cubeGroup = new THREE.Group();
  cubeGroup.rotation.x = Math.PI / 2;  
  scene.add(cubeGroup);

  animate();
}

function animate() {
  requestAnimationFrame(animate);
  renderer.render(scene, camera);
}

// 3D-Feld aktualisieren
function updateThreeJS(boardData, players) {
  cubeGroup.clear();

  // Material für die Kanten
  const edgeMaterial = new THREE.LineBasicMaterial({ color: 0x000000 });

  // 27 kleine Würfel mit Kanten
  for (let z = 0; z < 3; z++) {
    for (let y = 0; y < 3; y++) {
      for (let x = 0; x < 3; x++) {
        const boxGeometry = new THREE.BoxGeometry(1, 1, 1);
        const edges = new THREE.EdgesGeometry(boxGeometry);
        const line = new THREE.LineSegments(edges, edgeMaterial);
        line.position.set(x - 1, y - 1, z - 1);
        cubeGroup.add(line);
      }
    }
  }

  // Spielsteine anzeigen
  boardData.forEach(pos => {
    const [x, y, z, playerId] = pos;
    const player = players.find(p => p[0] === playerId);
    const color = player[3];
    const symbol = player[2];

    let mesh;

    if (symbol === "X") {
      // 3D-Kreuz erstellen
      mesh = new THREE.Group();

      const barSize = [0.6, 0.1, 0.1]; // Länge, Dicke, Dicke
      const material = new THREE.MeshBasicMaterial({ color });

      const xBar = new THREE.Mesh(new THREE.BoxGeometry(...barSize), material);
      const yBar = new THREE.Mesh(new THREE.BoxGeometry(barSize[1], barSize[0], barSize[2]), material);
      const zBar = new THREE.Mesh(new THREE.BoxGeometry(barSize[2], barSize[1], barSize[0]), material);

      mesh.add(xBar);
      mesh.add(yBar);
      mesh.add(zBar);
    } else {
      // Kugel für Spieler O
      const geometry = new THREE.SphereGeometry(0.4, 16, 16);
      const material = new THREE.MeshBasicMaterial({ color });
      mesh = new THREE.Mesh(geometry, material);
    }

    mesh.position.set(x - 1, y - 1, z - 1);
    mesh.rotation.x = Math.PI / 4;
    mesh.rotation.y = Math.PI / 4;
    cubeGroup.add(mesh);
  });
}

function rotateY(direction) {
  const angle = Math.PI / 12; // 15 Grad
  if (direction === 'left') {
    cubeGroup.rotation.z -= angle;
  } else if (direction === 'right') {
    cubeGroup.rotation.z += angle;
  }
}
