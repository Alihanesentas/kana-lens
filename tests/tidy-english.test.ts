import { describe, expect, test } from "vitest";
import { englishSentences, tidyEnglish } from "../src/tidy-english";

describe("tidying English typed quickly on a phone", () => {
  test("writes I as a capital", () => {
    expect(tidyEnglish("yesterday i went home")).toBe("Yesterday I went home.");
    expect(tidyEnglish("i'm tired and i've eaten")).toBe("I'm tired and I've eaten.");
  });

  test("puts back the apostrophe of a short form", () => {
    expect(tidyEnglish("my phone died so i couldnt call you back")).toBe("My phone died so I couldn't call you back.");
    expect(tidyEnglish("dont go, thats late")).toBe("Don't go, that's late.");
    expect(tidyEnglish("im here")).toBe("I'm here.");
  });

  test("writes out wanna, gonna and gotta", () => {
    expect(tidyEnglish("i wanna go")).toBe("I want to go.");
    expect(tidyEnglish("we're gonna be late")).toBe("We're going to be late.");
    expect(tidyEnglish("i gotta leave")).toBe("I have to leave.");
  });

  test("ends a question with a question mark and anything else with a full stop", () => {
    expect(tidyEnglish("could i get a coffee without sugar please")).toBe("Could I get a coffee without sugar please?");
    expect(tidyEnglish("where is the station")).toBe("Where is the station?");
    expect(tidyEnglish("the station is far")).toBe("The station is far.");
  });

  test("leaves a sentence that already ends well as it is", () => {
    expect(tidyEnglish("Is it far?")).toBe("Is it far?");
    expect(tidyEnglish("Wow!")).toBe("Wow!");
    expect(tidyEnglish("It's mine.")).toBe("It's mine.");
  });

  test("does not touch words that only look like short forms", () => {
    expect(tidyEnglish("we were ill, its fur was wet")).toBe("We were ill, its fur was wet.");
  });
});

describe("cutting English into sentences", () => {
  test("cuts after a full stop, question or exclamation mark and at line ends", () => {
    expect(englishSentences("I've been learning for two months. It's hard! Is it?\nyes")).toEqual([
      "I've been learning for two months.",
      "It's hard!",
      "Is it?",
      "yes",
    ]);
  });

  test("keeps numbers and short words with a full stop whole", () => {
    expect(englishSentences("It costs 3.50 dollars. Mr. Tanaka said so.")).toEqual(["It costs 3.50 dollars.", "Mr. Tanaka said so."]);
  });
});
