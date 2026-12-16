# LogicForge

Digital logic design automation and verification platform: build a circuit or type Boolean
equations, then generate a truth table, Verilog, a self-checking testbench, and run it in Icarus Verilog.

**Status: Phase 1 of 10 (project skeleton).** Only the project layout, a health endpoint and the
page shell exist. Each unbuilt page says which stage delivers it.

## Layout

    backend/    FastAPI app (app/) and pytest tests (tests/)
    frontend/   React + TypeScript + Vite + Tailwind

## Run locally (Windows, PowerShell)

Backend:

    python -m venv .venv
    .venv\Scripts\Activate.ps1
    pip install -r requirements.txt
    cd backend
    uvicorn app.main:app --reload

Frontend (second terminal):

    cd frontend
    npm install
    npm run dev

## Tests

    pytest
    cd frontend && npm test

## Roadmap

1. Skeleton (done)  2. LF-IR, gates, truth tables  3. Expression parser  4. Verilog and testbench
5. Circuit editor  6. IC library  7. Simulation and waveforms  8. Optimization
9. Database and projects  10. Docs and release

## Known limitations

Everything beyond the skeleton is still to be built.
