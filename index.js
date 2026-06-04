const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason
} = require("@whiskeysockets/baileys")

const qrcode = require("qrcode-terminal")
const fs = require("fs")

const cooldown = {}
const userState = {}
const bookingData = {}

const ADMIN =
"6282227039163@s.whatsapp.net" // GANTI NOMOR ADMIN

async function startBot() {

  const { state, saveCreds } =
    await useMultiFileAuthState("./session")

  const sock = makeWASocket({
    auth: state,
    printQRInTerminal: false
  })

  sock.ev.on("creds.update", saveCreds)

  sock.ev.on(
    "connection.update",
    ({ connection, qr, lastDisconnect }) => {

      if (qr) {
        qrcode.generate(
          qr,
          { small: true }
        )
      }

      if (connection === "open") {
        console.log("✅ Bot Connected")
      }

      if (connection === "close") {

        console.log(
          "Connection Closed"
        )

        const shouldReconnect =
          lastDisconnect?.error?.output?.statusCode !==
          DisconnectReason.loggedOut

        if (shouldReconnect) {

          setTimeout(() => {

            startBot()

          }, 5000)

        }

      }

    }
  )

  sock.ev.on(
    "messages.upsert",
    async ({ messages }) => {

      try {

        const msg = messages[0]

        if (!msg.message) return
        if (msg.key.fromMe) return

        const sender =
          msg.key.remoteJid

        const text =
          msg.message.conversation ||
          msg.message.extendedTextMessage?.text ||
          ""

        const message =
          text.toLowerCase().trim()

        if (!message) return

        console.log(
          sender,
          ":",
          message
        )

        // cooldown

        const now = Date.now()

        if (
          cooldown[sender] &&
          now - cooldown[sender] < 2000
        ) return

        cooldown[sender] = now

        // reset menu

        if (

          message === "menu" ||
          message === "start" ||
          message === "halo" ||
          message === "hai"

        ) {

          delete userState[sender]

          return sock.sendMessage(
            sender,
            {
text:
`Halo 👋

Selamat datang di F_Beauty ✨

1️⃣ Konsultasi Admin
2️⃣ Layanan
3️⃣ Kursus
4️⃣ Booking

Ketik MENU kapan saja`
            }
          )

        }

        // ==================
        // BOOKING NAMA
        // ==================

        if (
          userState[sender] ===
          "booking_nama"
        ) {

          bookingData[sender] = {}

          bookingData[sender].nama =
            text

          userState[sender] =
            "booking_layanan"

          return sock.sendMessage(
            sender,
            {
text:
`Pilih layanan:

1. Makeup Jogja by Fita
2. Nail Art F_Beauty
3. Eyelash Extension`
            }
          )

        }

        // layanan

        if (
          userState[sender] ===
          "booking_layanan"
        ) {

          const layanan = {

            "1":
"Makeup Jogja by Fita",

            "2":
"Nail Art F_Beauty",

            "3":
"Eyelash Extension"

          }

          if (!layanan[text]) {

            return sock.sendMessage(
              sender,
              {
text:
"Pilih 1-3 ya 😊"
              }
            )

          }

          bookingData[sender]
            .layanan =
              layanan[text]

          userState[sender] =
            "booking_tanggal"

          return sock.sendMessage(
            sender,
            {
text:
"Masukkan tanggal booking\nContoh: 07-05-2026"
            }
          )

        }

        // tanggal

        if (
          userState[sender] ===
          "booking_tanggal"
        ) {

          bookingData[sender]
            .tanggal =
              text

          userState[sender] =
            "booking_jam"

          return sock.sendMessage(
            sender,
            {
text:
"Masukkan jam booking\nContoh: 10:00"
            }
          )

        }

        // jam + save

        if (
          userState[sender] ===
          "booking_jam"
        ) {

          bookingData[sender]
            .jam =
              text

          let db = []

          if (
            fs.existsSync(
              "booking.json"
            )
          ) {

            db = JSON.parse(

              fs.readFileSync(
                "booking.json"
              )

            )

          }

          const bentrok =
            db.find(item => {

              return (

                item.layanan ===
                bookingData[sender]
                  .layanan &&

                item.tanggal ===
                bookingData[sender]
                  .tanggal &&

                item.jam ===
                bookingData[sender]
                  .jam

              )

            })

          if (bentrok) {

            return sock.sendMessage(
              sender,
              {
text:
`❌ Jadwal sudah terisi

Silakan pilih jam lain 😊`
              }
            )

          }

          const hasilBooking = {

            ...bookingData[sender],

            nomor:
              sender,

            createdAt:
              new Date()
              .toLocaleString()

          }

          db.push(
            hasilBooking
          )

          fs.writeFileSync(

            "booking.json",

            JSON.stringify(
              db,
              null,
              2
            )

          )

          // kirim ke admin

          await sock.sendMessage(

            ADMIN,

            {

text:
`📢 BOOKING BARU

Nama:
${hasilBooking.nama}

Layanan:
${hasilBooking.layanan}

Tanggal:
${hasilBooking.tanggal}

Jam:
${hasilBooking.jam}

Nomor:
${sender}`

            }

          )

          // kirim ke customer

          await sock.sendMessage(

            sender,

            {

text:
`✅ BOOKING BERHASIL

Nama:
${hasilBooking.nama}

Layanan:
${hasilBooking.layanan}

Tanggal:
${hasilBooking.tanggal}

Jam:
${hasilBooking.jam}

Status:
Menunggu konfirmasi admin 😊`

            }

          )

          delete bookingData[sender]
          delete userState[sender]

          return

        }

        // layanan menu

        if (message === "2") {

          userState[sender] =
            "layanan"

          return sock.sendMessage(
            sender,
            {
text:
`✨ Pilih layanan:

1. Makeup
2. Nail Art
3. Eyelash`
            }
          )

        }

        // kursus

        if (message === "3") {

          return sock.sendMessage(
            sender,
            {
text:
`🎓 Kursus:

1. Makeup
2. Eyelash
3. Nail Art`
            }
          )

        }

        // booking

        if (message === "4") {

          userState[sender] =
            "booking_nama"

          return sock.sendMessage(
            sender,
            {
text:
"Masukkan nama Anda 😊"
            }
          )

        }

        // konsultasi

        if (message === "1") {

          return sock.sendMessage(
            sender,
            {
text:
"💖 Admin akan membantu Anda"
            }
          )

        }

        return sock.sendMessage(
          sender,
          {
text:
"Ketik MENU 😊"
          }
        )

      } catch (err) {

        console.log(err)

      }

    }
  )

}

startBot()