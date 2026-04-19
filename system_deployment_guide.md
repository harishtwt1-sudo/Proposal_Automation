# Touchworld Proposal Automation - Deployment & Autostart Guide

This document explains how your application automatically starts and the exact steps required to install it on another computer.

## Part 1: How It Starts Every Time You Reboot

Your application is managed by Docker, and the configuration file (`docker-compose.yml`) is set to `restart: unless-stopped` for both the frontend and backend. 

Because of this, **you don't actually need to type any commands to start the app when you restart your PC**. All you need is for Docker to launch.

### To ensure it works completely automatically:
1. Open **Docker Desktop** from your Windows start menu.
2. Click the **Gear icon** (Settings) in the top right.
3. On the **General** tab, make sure the box next to **"Start Docker Desktop when you log in"** is checked.
4. Click **Apply & Restart** (if you had to change it).

As long as Docker Desktop opens when you log in, your system will automatically read your application's settings and turn on the `touchworld_frontend` and `touchworld_backend` services in the background. You can simply open your browser and go to `http://localhost:3000` about 1-2 minutes after starting your PC.

---

## Part 2: Installing The App on Another PC

To move or deploy this entire system to a fresh computer, you will need to take the project files with you and install Docker on the new machine.

### Step 1: Prepare the Target PC
1. Download and install [Docker Desktop](https://www.docker.com/products/docker-desktop) on the new PC.
2. Download and install [Git](https://git-scm.com/downloads) (optional, but recommended if you are downloading code from a repository).
3. If this is a new Windows PC, Docker will likely require you to update WSL2 (Windows Subsystem for Linux). Just follow whatever prompts Docker gives you during installation!

### Step 2: Transfer the App Files
You must copy the entire application folder to the new PC.
- You can copy the entire `Touchworld Proposal Automation` folder using a USB drive. 
- *Note:* Before copying the folder via USB, you should ideally delete the `node_modules` folders inside the `backend` and `frontend` directories to make the transfer much faster. Docker will automatically reinstall dependencies anyway! 
- If you use GitHub, you can simply run `git clone` on the new machine to pull the latest code.

### Step 3: Run the Application on the New PC
Once Docker Desktop is installed and running, and your folder is transferred:

1. Open **PowerShell** or **Command Prompt** on the new PC.
2. Navigate to your application folder. For example:
   ```cmd
   cd "C:\Users\YourUser\Documents\Touchworld Proposal Automation"
   ```
3. Look for the `docker-compose.yml` file. If it is there, run the following command to build everything for the first time:
   ```cmd
   docker compose up --build -d
   ```
4. Wait for the download and build process to finish. It will recreate the database and install all needed dependencies automatically.
5. Once complete, you can open your browser to `http://localhost:3000` and view the app! 

> [!NOTE]
> Database Data: If you want to keep the exact same database records (quotes, users, settings) from your old computer, ensure you copy over the `touchworld.db`, `touchworld.db-wal`, and `touchworld.db-shm` files found in the `backend` folder!
