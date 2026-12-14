import { pilot } from '../src/flight.js'

// Press or release keys every 150 ms, carrying the unused fraction to the next decision.
export function keyboardPilot() {
  const keys = {}, debt = { forward: 0, lift: 0, turn: 0 }
  return (s, i) => {
    if (i % 18 === 0) {
      const goal = pilot(s)
      for (const name in debt) {
        debt[name] += goal[name]
        keys[name] = Math.round(debt[name])
        debt[name] -= keys[name]
      }
    }
    return keys
  }
}
