const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason
} = require("@whiskeysockets/baileys")

const Pino = require("pino")
const qrcode = require("qrcode-terminal")

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState("session")

  const sock = makeWASocket({
    auth: state,
    logger: Pino({ level: "silent" })
  })

  // Save session
  sock.ev.on("creds.update", saveCreds)

  // CONNECTION + QR
  sock.ev.on("connection.update", (update) => {
    const { connection, qr, lastDisconnect } = update

    if (qr) {
      console.log("📌 Scan this QR code with WhatsApp")
      qrcode.generate(qr, { small: true })
    }

    if (connection === "open") {
      console.log("✅ WhatsApp connected successfully")
    }

    if (
      connection === "close" &&
      lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut
    ) {
      console.log("🔄 Reconnecting...")
      startBot()
    }
  })

  // MESSAGE HANDLER (THIS IS THE FIX)
  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    if (type !== "notify") return

    const msg = messages[0]
    if (!msg.message) return

    const from = msg.key.remoteJid

    // 🔹 Get message text correctly
    let text = ""
    if (msg.message.conversation) {
      text = msg.message.conversation
    } else if (msg.message.extendedTextMessage?.text) {
      text = msg.message.extendedTextMessage.text
    } else if (msg.message.ephemeralMessage?.message?.extendedTextMessage?.text) {
      text = msg.message.ephemeralMessage.message.extendedTextMessage.text
    }

    if (!text) return

    const command = text.trim().toLowerCase()

    // ===== COMMANDS =====

    if (command === ".ping") {
      await sock.sendMessage(from, { text: "🏓 Pong!" })
    }

    if (command === ".menu") {
      await sock.sendMessage(from, {
        text:
`📋 *BOT MENU*

• .ping  – test bot
• .time  – current time
• .owner – bot owner
`
      })
    }

    if (command === ".time") {
      const time = new Date().toLocaleString()
      await sock.sendMessage(from, { text: `🕒 Time: ${time}` })
    }

    if (command === ".owner") {
      await sock.sendMessage(from, {
        text: "👤 Bot Owner: Prince\n🤖 WhatsApp Bot (Baileys)"
      })
    }
  })
}

startBot()
