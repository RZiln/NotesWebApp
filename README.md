# Notepad

Vilniaus universiteto projektas asmeniniams užrašams kurti, peržiūrėti ir grupuoti pagal kategorijas.

**Komanda.**
Radvilas – API, autentifikavimas, užrašai, kategorijos ir testai
Rokas Mizerevičius – dizainas ir „About“ puslapis
Said Seydaliev – Duomenu bazės projektavimas.

**Technologijos.** Node.js 24 LTS su npm, Express 5.3.0, React 19.3.1, TypeScript 7.0.2, Vite 8.3.8, Supabase SDK 2.119.2, Supabase Auth ir PostgreSQL. npm priklausomybės užfiksuotos `package-lock.json` failuose.

## Paleidimas

1. Atidarykite projekto šakninį katalogą ir įdiekite priklausomybes.

   ```powershell
   npm.cmd --prefix ./backend ci
   npm.cmd --prefix ./notes-app/frontend ci
   ```

Reikia su setupint per supabase visus secret keys etc, .env faile

## Demonstracija ir prieiga

Per **Create an account** susikurkite demonstracinę paskyrą su valdomu el. paštu ir unikaliu slaptažodžiu. Patvirtinkite el. paštą ir naudokite išgalvotus užrašus. Su integruotu „Supabase“ paštu naudokite projekto komandos nario adresą.

Lankytojai gali registruotis ir prisijungti. Prisijungę naudotojai mato tik savo užrašus, gali juos kurti, peržiūrėti, redaguoti, trinti, priskirti kategorijoms ir filtruoti. Kategorijos saugomos naršyklėje ir nesinchronizuojamos tarp įrenginių.

## Testai

```powershell
npm.cmd --prefix ./backend test
npm.cmd --prefix ./notes-app/frontend test
```

## DI DEKLARACIJA
Projekto metu buvo naudojamas dirbtinio intelekto įrankis „ChatGPT“, kuris padėjo spręsti programavimo problemas, ieškoti klaidų kode, konsultuotis dėl technologijų naudojimo bei rengti techninę dokumentaciją. DI pateikti sprendimai buvo peržiūrimi ir pritaikomi pagal projekto poreikius. Už galutinį programos kodą, jo veikimą ir pateiktą dokumentaciją atsako komandos nariai.
