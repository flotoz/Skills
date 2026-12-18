import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
  bendCount,
  bendProblems,
} from "../skills/illustrate-it/scripts/edge-bends.mjs";

const point = (x, y) => ({ x, y });
const encoded = (points) =>
  Buffer.from(JSON.stringify(points)).toString("base64");
const edge = (id, points) =>
  `<path id="my-svg-${id}" class="edge-pattern-solid flowchart-link" data-id="${id}" data-points="${encoded(points)}"/>`;

describe("bend count", () => {
  it("counts no bend on a straight edge", () =>
    assert.equal(bendCount([point(0, 0), point(50, 0), point(100, 0)]), 0));

  it("counts each change of direction", () =>
    assert.equal(
      bendCount([
        point(0, 0),
        point(10, 0),
        point(10, 20),
        point(30, 20),
        point(30, 40),
      ]),
      3,
    ));

  it("ignores a jog too small to see", () =>
    assert.equal(
      bendCount([
        point(0, 0),
        point(0, 20),
        point(1, 20),
        point(1, 40),
        point(30, 40),
      ]),
      1,
    ));

  it("ignores repeated points", () =>
    assert.equal(
      bendCount([point(0, 0), point(0, 0), point(10, 0), point(10, 10)]),
      1,
    ));
});

describe("bend problems", () => {
  it("accepts edges of at most two bends", () =>
    assert.deepEqual(
      bendProblems(
        edge("L_a_b_0", [
          point(0, 0),
          point(10, 0),
          point(10, 20),
          point(30, 20),
        ]),
      ),
      [],
    ));

  it("names an edge that bends more than twice", () => {
    const [problem] = bendProblems(
      edge("L_usecase_cosmosReader_0", [
        point(0, 0),
        point(10, 0),
        point(10, 20),
        point(30, 20),
        point(30, 40),
      ]),
    );
    assert.match(problem, /usecase → cosmosReader bends 3 times/);
  });
});
