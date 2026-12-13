const { app, BrowserWindow, ipcMain, dialog, safeStorage, shell } = require('electron')
const path = require('path')
const fs = require('fs')
const crypto = require('crypto')
const CryptoJS = require('crypto-js')
const { machineIdSync } = require('node-machine-id')
const { autoUpdater } = require('electron-updater')

const SAFE_STORAGE_MARKER = 'SAFE:'
const PBKDF2_MARKER = 'PBKDF2_V2:'
const LEGACY_ENCRYPTION_MARKER = 'ENCRYPTED_V1:'
const MAX_PAYLOAD_BYTES = 50 * 1024 * 1024 // 50 MB safety cap

let cachedMachineKey = null
function getMachineKey() {
    if (cachedMachineKey === null) {
        cachedMachineKey = machineIdSync()
    }
    return cachedMachineKey
}

// Using the OS AppData/Documents folder for safe, permanent storage
const userDataPath = app.getPath('userData')
const backupFilePath = path.join(userDataPath, 'scheduler_database.json')

function encryptWithPbkdf2(text) {
    const salt = crypto.randomBytes(16)
    const iv = crypto.randomBytes(12)
    const key = crypto.pbkdf2Sync(getMachineKey(), salt, 100000, 32, 'sha256')
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
    const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()])
    const tag = cipher.getAuthTag()
    return PBKDF2_MARKER + JSON.stringify({
        salt: salt.toString('base64'),
        iv: iv.toString('base64'),
        tag: tag.toString('base64'),
        ciphertext: encrypted.toString('base64'),
    })
}

function decryptWithPbkdf2(payloadStr) {
    const parsed = JSON.parse(payloadStr)
    const salt = Buffer.from(parsed.salt, 'base64')
    const iv = Buffer.from(parsed.iv, 'base64')
    const tag = Buffer.from(parsed.tag, 'base64')
    const ciphertext = Buffer.from(parsed.ciphertext, 'base64')
    const key = crypto.pbkdf2Sync(getMachineKey(), salt, 100000, 32, 'sha256')
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv)
    decipher.setAuthTag(tag)
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()])
    return decrypted.toString('utf8')
}

function encrypt(text) {
    if (safeStorage && typeof safeStorage.isEncryptionAvailable === 'function' && safeStorage.isEncryptionAvailable()) {
        const encryptedBuf = safeStorage.encryptString(text)
        return SAFE_STORAGE_MARKER + encryptedBuf.toString('base64')
    }
    return encryptWithPbkdf2(text)
}

function decrypt(rawContent) {
    if (rawContent.startsWith(SAFE_STORAGE_MARKER)) {
        const base64 = rawContent.slice(SAFE_STORAGE_MARKER.length)
        return safeStorage.decryptString(Buffer.from(base64, 'base64'))
    }
    if (rawContent.startsWith(PBKDF2_MARKER)) {
        return decryptWithPbkdf2(rawContent.slice(PBKDF2_MARKER.length))
    }
    if (rawContent.startsWith(LEGACY_ENCRYPTION_MARKER)) {
        const actualCiphertext = rawContent.slice(LEGACY_ENCRYPTION_MARKER.length)
        const bytes = CryptoJS.AES.decrypt(actualCiphertext, getMachineKey())
        return bytes.toString(CryptoJS.enc.Utf8)
    }
    // Backward-compatible fallback for unencrypted legacy JSON files
    return rawContent
}

function isAllowedExternalUrl(rawUrl) {
    try {
        const parsed = new URL(rawUrl)
        return parsed.protocol === 'https:'
    } catch {
        return false
    }
}

function isAllowedAppUrl(rawUrl) {
    if (process.env.NODE_ENV === 'development') {
        return rawUrl.startsWith('http://localhost:5173')
    }
    return rawUrl.startsWith('file://')
}

function createWindow() {
    const win = new BrowserWindow({
        width: 1200,
        height: 800,
        minWidth: 900,
        minHeight: 600,
        webPreferences: {
            preload: path.join(__dirname, 'preload.cjs'),
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true,
        },
    })

    // Prevent untrusted popups; open safe external HTTPS links in the OS browser
    win.webContents.setWindowOpenHandler(({ url }) => {
        if (isAllowedExternalUrl(url)) {
            shell.openExternal(url).catch((err) => {
                console.error('Failed to open external URL:', err)
            })
        }
        return { action: 'deny' }
    })

    // Guard against unexpected navigation away from the app origin
    win.webContents.on('will-navigate', (event, url) => {
        if (!isAllowedAppUrl(url)) {
            event.preventDefault()
            if (isAllowedExternalUrl(url)) {
                shell.openExternal(url).catch((err) => {
                    console.error('Failed to open external URL:', err)
                })
            }
        }
    })

    // In production, load the built HTML file
    // In dev mode, load the Vite dev server
    if (process.env.NODE_ENV === 'development') {
        win.loadURL('http://localhost:5173')
        win.webContents.openDevTools()
    } else {
        // Correct pathing for Electron builder output
        win.loadFile(path.join(__dirname, '../dist/index.html'))
    }
}

// ------ NATIVE FILE SYSTEM HANDLERS ------
ipcMain.handle('save-data', async (_event, data) => {
    try {
        if (data === null || typeof data !== 'object' || Array.isArray(data)) {
            return { success: false, error: 'Invalid payload: expected a plain object.' }
        }
        const serialized = JSON.stringify(data, null, 2)
        if (Buffer.byteLength(serialized, 'utf8') > MAX_PAYLOAD_BYTES) {
            return { success: false, error: 'Payload exceeds maximum allowed size.' }
        }
        const encrypted = encrypt(serialized)
        const tempFilePath = `${backupFilePath}.tmp.${process.pid}.${Date.now()}`
        await fs.promises.mkdir(userDataPath, { recursive: true })
        await fs.promises.writeFile(tempFilePath, encrypted, 'utf8')
        await fs.promises.rename(tempFilePath, backupFilePath)
        return { success: true }
    } catch (err) {
        console.error('Failed to save data natively:', err)
        return { success: false, error: err.message }
    }
})

ipcMain.handle('load-data', async () => {
    try {
        let rawContent
        try {
            rawContent = await fs.promises.readFile(backupFilePath, 'utf8')
        } catch (readErr) {
            if (readErr && readErr.code === 'ENOENT') {
                return { success: true, data: null } // No file yet
            }
            throw readErr
        }
        const decrypted = decrypt(rawContent)
        if (!decrypted) {
            return { success: false, error: 'Failed to decrypt saved data.' }
        }
        return { success: true, data: JSON.parse(decrypted) }
    } catch (err) {
        console.error('Failed to load data natively:', err)
        return { success: false, error: err.message }
    }
})

// ------ APP LIFECYCLE ------
app.whenReady().then(() => {
    createWindow()

    // Check for updates after window is created
    autoUpdater.checkForUpdatesAndNotify()

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow()
        }
    })
})

// ------ AUTO UPDATER EVENTS ------
autoUpdater.on('update-available', () => {
    console.log('Update available.')
})

autoUpdater.on('update-downloaded', (info) => {
    dialog.showMessageBox({
        type: 'info',
        title: 'Update Ready',
        message: `Version ${info.version} has been downloaded and is ready to install.`,
        buttons: ['Restart and Install', 'Later'],
    }).then((result) => {
        if (result.response === 0) {
            autoUpdater.quitAndInstall()
        }
    })
})

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit()
    }
})
