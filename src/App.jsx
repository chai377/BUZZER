import { useState, useEffect } from "react";

import {
  ref,
  onValue,
  set,
  update,
  runTransaction,
  serverTimestamp
} from "firebase/database";

import { database, auth } from "./firebase";

import {
  signInAnonymously,
  onAuthStateChanged
} from "firebase/auth";

import "./App.css";

function App() {
  const [participant, setParticipant] = useState("");
  const [team, setTeam] = useState("");
  const [joined, setJoined] = useState(false);
  const [hasBuzzed, setHasBuzzed] = useState(false);
  const [buzzMessage, setBuzzMessage] = useState("");
  const [room, setRoom] = useState({});
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const isHost =
    new URLSearchParams(window.location.search).get("host") === "1";

  // Firebase authentication
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        setLoading(false);
      } else {
        try {
          await signInAnonymously(auth);
        } catch (error) {
          console.error(error);
          setLoading(false);
        }
      }
    });

    return unsubscribe;
  }, []);

  // Listen to Firebase room data
  useEffect(() => {
    const roomRef = ref(database, "tesseratrix/room");

    return onValue(roomRef, (snapshot) => {
      setRoom(snapshot.val() || {});
    });
  }, []);

  // Reset buzzer when a new question starts
  useEffect(() => {
    setHasBuzzed(false);
    setBuzzMessage("");
  }, [room.questionId]);

  // Participant registration
  const joinRoom = async () => {
    if (!team) {
      alert("Please select your team first!");
      return;
    }

    if (!participant.trim()) {
      alert("Please enter your participant name!");
      return;
    }

    if (!user) {
      alert("Please wait for connection!");
      return;
    }

    try {
      await set(
        ref(database, `tesseratrix/room/participants/${user.uid}`),
        {
          name: participant.trim(),
          team,
          joinedAt: Date.now()
        }
      );

      setJoined(true);
    } catch (error) {
      console.error(error);
      alert("Unable to join. Please try again.");
    }
  };

  // Participant buzzer
  const pressBuzzer = async () => {
    if (!room.questionActive) {
      setBuzzMessage("Please wait for the host!");
      return;
    }

    if (room.activeTeam !== team) {
      setBuzzMessage("Your team has not been called yet!");
      return;
    }

    if (!room.questionId || !user) return;

    const pressRef = ref(
      database,
      `tesseratrix/room/presses/${room.questionId}/${user.uid}`
    );

    try {
      const result = await runTransaction(
        pressRef,
        (currentData) => {
          if (currentData !== null) return;

          return {
            name: participant,
            team,
            pressedAt: serverTimestamp()
          };
        }
      );

      setHasBuzzed(true);

      setBuzzMessage(
        result.committed
          ? "Your buzzer press is recorded!"
          : "Your press is already recorded!"
      );
    } catch (error) {
      console.error(error);
      setBuzzMessage("Could not record your press. Try again.");
    }
  };

  // Host starts a question
  const startQuestion = async (selectedTeam) => {
    const newQuestionId = "Q" + Date.now();

    try {
      await update(ref(database, "tesseratrix/room"), {
        activeTeam: selectedTeam,
        questionId: newQuestionId,
        questionActive: true,
        startedAt: serverTimestamp()
      });
    } catch (error) {
      console.error(error);
      alert("Could not start the question!");
    }
  };

  // Host stops the buzzer
  const stopQuestion = async () => {
    try {
      await update(ref(database, "tesseratrix/room"), {
        questionActive: false
      });
    } catch (error) {
      console.error(error);
      alert("Could not stop the buzzer!");
    }
  };

  // Loading screen
  if (loading) {
    return (
      <div className="app">
        <h1>TESSERATRIX</h1>
        <h2>Connecting to Live Buzzer...</h2>
      </div>
    );
  }

  // HOST DASHBOARD
  if (isHost) {
    const presses = room.questionId
      ? room.presses?.[room.questionId] || {}
      : {};

    const ranking = Object.entries(presses)
      .map(([uid, data]) => ({ uid, ...data }))
      .sort(
        (a, b) => (a.pressedAt || 0) - (b.pressedAt || 0)
      );

    return (
      <div className="app">
        <div className="host-card">

          <h1>TESSERATRIX</h1>

          <h2 className="host-title">
            HOST CONTROL DASHBOARD
          </h2>

          <div className="team-selection">
            <h3>SELECT TEAM</h3>

            <div className="teams">
              {["A", "B", "C", "D", "E"].map((selectedTeam) => (
                <button
                  key={selectedTeam}
                  className={
                    room.activeTeam === selectedTeam &&
                    room.questionActive
                      ? "selected-team"
                      : ""
                  }
                  onClick={() => startQuestion(selectedTeam)}
                >
                  TEAM {selectedTeam}
                </button>
              ))}
            </div>
          </div>

          <div className="host-status">

            <h3>
              Active Team: {room.activeTeam || "None"}
            </h3>

            <h3>
              Status:
              <span
                className={
                  room.questionActive
                    ? "active-status"
                    : "stopped-status"
                }
              >
                {room.questionActive ? " ACTIVE" : " STOPPED"}
              </span>
            </h3>

            <button
              className="stop-button"
              onClick={stopQuestion}
              disabled={!room.questionActive}
            >
              STOP BUZZER
            </button>

          </div>

          <div className="ranking-section">

            <h2>LIVE BUZZER RANKING</h2>

            {ranking.length === 0 ? (
              <p>No participants have pressed yet.</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Rank</th>
                    <th>Team</th>
                    <th>Participant</th>
                    <th>Press Time</th>
                  </tr>
                </thead>

                <tbody>
                  {ranking.map((item, index) => (
                    <tr key={item.uid}>
                      <td>{index + 1}</td>
                      <td>{item.team}</td>
                      <td>{item.name}</td>
                      <td>
                        {typeof item.pressedAt === "number" &&
                        typeof room.startedAt === "number"
                          ? `${(
                              (item.pressedAt - room.startedAt) /
                              1000
                            ).toFixed(3)} sec`
                          : "Recording..."}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

          </div>

        </div>
      </div>
    );
  }

  // PARTICIPANT SCREEN
  return (
    <div className="app">
      <div className="main-card">

        <h1>TESSERATRIX</h1>

        <h2 className="subtitle">
          LIVE BUZZER ARENA
        </h2>

        {!joined ? (
          <div className="registration">

            <h3>Participant Registration</h3>

            <label>Enter your team</label>

            <select
              value={team}
              onChange={(e) => setTeam(e.target.value)}
            >
              <option value="">Choose your team</option>

              {["A", "B", "C", "D", "E"].map((value) => (
                <option key={value} value={value}>
                  Team {value}
                </option>
              ))}
            </select>

            <label>Enter participant name</label>

            <input
              type="text"
              placeholder="Your assigned name"
              value={participant}
              onChange={(e) => setParticipant(e.target.value)}
            />

            <button
              className="join-button"
              onClick={joinRoom}
            >
              JOIN BUZZER
            </button>

          </div>
        ) : (
          <div className="buzzer-screen">

            <h2>Welcome, {participant}!</h2>

            <div className="team-badge">
              TEAM {team}
            </div>

            <p className="status-text">
              {room.questionActive && room.activeTeam === team
                ? "Your team is active! Press now!"
                : "Waiting for your team to be called..."}
            </p>

            <button
              className={`buzzer-button ${
                hasBuzzed ? "buzzed" : ""
              }`}
              onClick={pressBuzzer}
              disabled={
                !room.questionActive ||
                room.activeTeam !== team ||
                hasBuzzed
              }
              aria-label="Press buzzer"
            >
              <span className="buzzer-icon">🔔</span>

              <span>
                {hasBuzzed ? "PRESSED!" : "BUZZ!"}
              </span>
            </button>

            <p className="buzz-message">
              {buzzMessage}
            </p>

          </div>
        )}

      </div>
    </div>
  );
}

export default App;