Start the backend in one PowerShell terminal.

```powershell
npm.cmd --prefix .\backend start
```

Start the frontend in a second PowerShell terminal.

```powershell
npm.cmd --prefix .\notes-app\frontend run dev
```

Run the backend and frontend unit tests from the repository root with Node.js 24 or newer. The tests run without starting either server or connecting to Supabase.

```powershell
npm.cmd --prefix .\backend test
npm.cmd --prefix .\notes-app\frontend test
```

