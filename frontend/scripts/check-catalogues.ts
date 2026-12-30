/**
 * Verifies that every bundled Maths Puzzle and Sudoku can actually be finished.
 * Run with: npx tsx scripts/check-catalogues.ts
 */
import { MATHS_CATALOGUE } from "../src/game/mathspuzzles/catalogue";
import type { MathsCell, MathsGrid } from "../src/game/mathspuzzles/types";
import { SUDOKU_CATALOGUE } from "../src/game/sudoku/catalogue";
import { countSolutions } from "../src/game/sudoku/engine";
import { getSudokuPuzzleId, SUDOKU_TIERS } from "../src/game/sudoku/types";

const problems: string[] = [];

function calculate(a: number, operator: string | undefined, b: number): number {
  switch (operator) {
    case "+": return a + b;
    case "-": return a - b;
    case "*": return a * b;
    case "/": return a / b;
    default: return NaN;
  }
}

/** Follows the single winding path of a chain puzzle (levels 1-50). */
function chainPath(grid: MathsGrid): MathsCell[] {
  const path: MathsCell[] = [];
  const seen = new Set<string>();
  const open = (r: number, c: number) => {
    const cell = grid[r]?.[c];
    return cell !== undefined && cell.type !== "empty" && !seen.has(`${r},${c}`);
  };
  let r = 0;
  let c = 0;
  while (true) {
    path.push(grid[r][c]);
    seen.add(`${r},${c}`);
    if (open(r, c + 1)) c += 1;
    else if (open(r, c - 1)) c -= 1;
    else if (open(r + 1, c)) r += 1;
    else return path;
  }
}

function checkEquations(level: number, cells: MathsCell[]) {
  for (let i = 0; i + 4 < cells.length; i += 4) {
    const [a, op, b, equals, result] = cells.slice(i, i + 5);
    if (
      equals.type !== "equals" ||
      calculate(Number(a.value), op.value, Number(b.value)) !== Number(result.value)
    ) {
      problems.push(`Maths ${level}: ${a.value} ${op.value} ${b.value} = ${result.value} is false`);
    }
  }
}

for (const puzzle of MATHS_CATALOGUE) {
  const { grid, level } = puzzle;
  const needed = grid.flat().filter((cell) => cell.isBlank).map((cell) => cell.value).sort();
  if (needed.join() !== [...puzzle.bank].sort().join()) {
    problems.push(`Maths ${level}: tiles do not match the empty squares`);
  }

  if (level <= 50) {
    const path = chainPath(grid);
    if (path.length !== grid.flat().filter((cell) => cell.type !== "empty").length) {
      problems.push(`Maths ${level}: the chain is broken`);
    }
    checkEquations(level, path);
  } else {
    for (const i of [0, 2, 4]) {
      checkEquations(level, grid[i]);
      checkEquations(level, grid.map((row) => row[i]));
    }
  }
}

const sudokuById = new Map(SUDOKU_CATALOGUE.map((puzzle) => [puzzle.id, puzzle]));
for (const tier of SUDOKU_TIERS) {
  for (let number = 1; number <= tier.gameCount; number += 1) {
    const id = getSudokuPuzzleId(tier.difficulty, number);
    const puzzle = sudokuById.get(id);
    if (!puzzle) {
      problems.push(`${id}: missing`);
      continue;
    }
    const matches = puzzle.puzzle.every((row, r) =>
      row.every((value, c) => value === 0 || value === puzzle.solution[r][c])
    );
    if (!matches || countSolutions(puzzle.puzzle, 2) !== 1) {
      problems.push(`${id}: does not have exactly one matching solution`);
    }
  }
}

if (problems.length > 0) {
  console.error(`${problems.length} problems found:\n${problems.join("\n")}`);
  process.exit(1);
}
console.log(`All ${MATHS_CATALOGUE.length} Maths Puzzles and ${sudokuById.size} Sudokus can be finished.`);
