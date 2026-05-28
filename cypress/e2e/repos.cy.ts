const GH = "https://api.github.com/users/*/repos*";

type StubRepo = {
  id: number;
  name: string;
  full_name: string;
  html_url: string;
  description: string | null;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  updated_at: string;
  pushed_at: string | null;
  archived: boolean;
};

function makeRepo(i: number, owner = "big-org", overrides: Partial<StubRepo> = {}): StubRepo {
  const name = overrides.name ?? `repo-${i.toString().padStart(3, "0")}`;
  return {
    id: i,
    name,
    full_name: `${owner}/${name}`,
    html_url: `https://github.com/${owner}/${name}`,
    description: `Auto-generated repo number ${i}.`,
    language: "TypeScript",
    stargazers_count: i,
    forks_count: 0,
    updated_at: "2026-05-01T12:00:00Z",
    pushed_at: "2026-05-01T12:00:00Z",
    archived: false,
    ...overrides,
  };
}

describe("GitHub Repos Viewer", () => {
  it("loads the default account (HDRUK) on first paint", () => {
    cy.intercept("GET", "https://api.github.com/users/HDRUK/repos*", {
      statusCode: 200,
      body: [],
      headers: { "content-type": "application/json" },
    }).as("loadHdruk");

    cy.visit("/");
    cy.wait("@loadHdruk");
    cy.get('[data-testid="current-account"]').should("have.text", "HDRUK");
  });

  it("renders a card per repo with name/language/stars, no-description placeholder, and pushed-at label", () => {
    cy.intercept("GET", "https://api.github.com/users/HDRUK/repos*", {
      fixture: "repos.json",
    }).as("loadHdruk");

    cy.visit("/");
    cy.wait("@loadHdruk");

    cy.get('[data-testid="repo-card"]').should("have.length", 3);
    cy.get('[data-repo-name="alpha-engine"]').within(() => {
      cy.get('[data-testid="repo-language"]').should("contain.text", "Rust");
      cy.get('[data-testid="repo-stars"]').should("contain.text", "12,345");
      cy.get('[data-testid="repo-pushed"]').should("contain.text", "pushed");
    });
    cy.get('[data-repo-name="beta-tools"]')
      .find('[data-testid="repo-description"]')
      .should("contain.text", "No description provided");
    cy.get('[data-repo-name="gamma-docs"]')
      .find('[data-testid="repo-language"]')
      .should("not.exist");
    // gamma-docs has pushed_at=null → falls back to updated_at, still shows "pushed"
    cy.get('[data-repo-name="gamma-docs"]')
      .find('[data-testid="repo-pushed"]')
      .should("contain.text", "pushed");
  });

  it("loads ?account=vercel directly on first paint", () => {
    cy.intercept("GET", "https://api.github.com/users/vercel/repos*", {
      fixture: "repos-vercel.json",
    }).as("loadVercel");

    cy.visit("/?account=vercel");
    cy.wait("@loadVercel").its("request.url").should("include", "/users/vercel/repos");
    cy.get('[data-testid="current-account"]').should("have.text", "vercel");
    cy.get('[data-repo-name="next.js"]').should("exist");
  });

  it("submitting a new account triggers a second fetch and updates the URL", () => {
    cy.intercept("GET", "https://api.github.com/users/HDRUK/repos*", {
      fixture: "repos.json",
    }).as("loadHdruk");
    cy.intercept("GET", "https://api.github.com/users/vercel/repos*", {
      fixture: "repos-vercel.json",
    }).as("loadVercel");

    cy.visit("/");
    cy.wait("@loadHdruk");

    cy.get('[data-testid="account-input"]').clear().type("vercel");
    cy.get('[data-testid="account-submit"]').click();

    cy.wait("@loadVercel");
    cy.location("search").should("eq", "?account=vercel");
    cy.get('[data-repo-name="next.js"]').should("exist");
  });

  it("typing in the search box filters in real time without firing a new request", () => {
    let calls = 0;
    cy.intercept("GET", GH, (req) => {
      calls += 1;
      req.reply({ fixture: "repos.json" });
    }).as("anyRepos");

    cy.visit("/");
    cy.wait("@anyRepos");
    cy.get('[data-testid="repo-card"]').should("have.length", 3);

    cy.get('[data-testid="search-input"]').type("alpha");
    cy.get('[data-testid="repo-card"]').should("have.length", 1);
    cy.get('[data-repo-name="alpha-engine"]').should("exist");

    cy.get('[data-testid="search-input"]').clear().type("zzzz-nope");
    cy.get('[data-testid="empty-state"]').should("contain.text", "zzzz-nope");

    cy.then(() => expect(calls, "no extra fetches").to.eq(1));
  });

  it("shows a friendly 404 with retry when the account doesn't exist", () => {
    cy.intercept("GET", "https://api.github.com/users/no-such-account-xyz/repos*", {
      statusCode: 404,
      body: { message: "Not Found" },
    }).as("notFound");

    cy.visit("/?account=no-such-account-xyz");
    cy.wait("@notFound");
    cy.get('[data-testid="error-state"]')
      .should("have.attr", "data-error-kind", "not_found")
      .and("contain.text", "no-such-account-xyz");
    cy.get('[data-testid="retry"]').should("be.visible");
  });

  it("shows a rate-limit error nudging the user to add a token", () => {
    cy.intercept("GET", "https://api.github.com/users/HDRUK/repos*", {
      statusCode: 403,
      headers: { "x-ratelimit-remaining": "0" },
      body: { message: "API rate limit exceeded" },
    }).as("ratelimited");

    cy.visit("/");
    cy.wait("@ratelimited");
    cy.get('[data-testid="error-state"]')
      .should("have.attr", "data-error-kind", "rate_limited")
      .and("contain.text", "rate limit");
  });

  it("walks all GitHub API pages when the account has more than 100 repos", () => {
    const page1 = Array.from({ length: 100 }, (_, i) => makeRepo(i + 1));
    const page2 = Array.from({ length: 25 }, (_, i) => makeRepo(101 + i));

    const seenPages: string[] = [];
    cy.intercept("GET", "https://api.github.com/users/big-org/repos*", (req) => {
      const u = new URL(req.url);
      const p = u.searchParams.get("page") ?? "1";
      seenPages.push(p);
      if (p === "1") req.reply({ body: page1 });
      else if (p === "2") req.reply({ body: page2 });
      else req.reply({ body: [] });
    }).as("repos");

    cy.visit("/?account=big-org");
    cy.wait("@repos");
    cy.wait("@repos");

    cy.then(() => {
      expect(seenPages, "fetched pages 1 and 2").to.deep.equal(["1", "2"]);
    });

    cy.get('[data-testid="result-count"]').should("contain.text", "Showing 125 of 125");
    cy.get('[data-testid="repo-card"]').should("have.length", 20);
    cy.get('[data-testid="page-indicator"]').should("contain.text", "Page 1 of 7");
  });

  it("shows fetch progress with the total derived from the Link header", () => {
    const page1 = Array.from({ length: 100 }, (_, i) => makeRepo(i + 1));
    const page2 = Array.from({ length: 100 }, (_, i) => makeRepo(101 + i));
    const page3 = Array.from({ length: 50 }, (_, i) => makeRepo(201 + i));

    cy.intercept("GET", "https://api.github.com/users/mid-org/repos*", (req) => {
      const u = new URL(req.url);
      const p = u.searchParams.get("page") ?? "1";
      if (p === "1") {
        req.reply({
          body: page1,
          headers: {
            Link: '<https://api.github.com/users/mid-org/repos?page=2&per_page=100>; rel="next", <https://api.github.com/users/mid-org/repos?page=3&per_page=100>; rel="last"',
          },
          delay: 600,
        });
      } else if (p === "2") {
        req.reply({ body: page2, delay: 600 });
      } else {
        req.reply({ body: page3 });
      }
    }).as("midRepos");

    cy.visit("/?account=mid-org");

    // After page 1 lands, totalPages = 3 (from Link rel=last)
    cy.get('[data-testid="fetch-progress-text"]', { timeout: 10000 }).should(
      "contain.text",
      "page 1 of 3",
    );
    cy.get('[data-testid="fetch-progress-text"]').should("contain.text", "100");

    // After all pages, the loading indicator is gone and results are shown
    cy.get('[data-testid="fetch-progress"]', { timeout: 15000 }).should("not.exist");
    cy.get('[data-testid="result-count"]').should("contain.text", "Showing 250 of 250");
  });

  it("paginates the in-memory list: 20 per page, prev/next, indicator", () => {
    const repos = Array.from({ length: 25 }, (_, i) => makeRepo(i + 1, "HDRUK"));
    cy.intercept("GET", "https://api.github.com/users/HDRUK/repos*", {
      body: repos,
    }).as("load");

    cy.visit("/");
    cy.wait("@load");

    cy.get('[data-testid="repo-card"]').should("have.length", 20);
    cy.get('[data-testid="page-indicator"]').should("contain.text", "Page 1 of 2");
    cy.get('[data-testid="page-prev"]').should("be.disabled");

    cy.get('[data-testid="page-next"]').click();
    cy.get('[data-testid="repo-card"]').should("have.length", 5);
    cy.get('[data-testid="page-indicator"]').should("contain.text", "Page 2 of 2");
    cy.get('[data-testid="page-next"]').should("be.disabled");
    cy.get('[data-testid="page-prev"]').should("not.be.disabled");
  });

  it("typing in the search box resets pagination to page 1", () => {
    const repos = Array.from({ length: 50 }, (_, i) => makeRepo(i + 1, "HDRUK"));
    cy.intercept("GET", "https://api.github.com/users/HDRUK/repos*", {
      body: repos,
    }).as("load");

    cy.visit("/");
    cy.wait("@load");

    cy.get('[data-testid="page-next"]').click();
    cy.get('[data-testid="page-indicator"]').should("contain.text", "Page 2");

    cy.get('[data-testid="search-input"]').type("repo-0");
    cy.get('[data-testid="page-indicator"]').should("contain.text", "Page 1");
  });

  it("sorts client-side by name, stars, and forks (asc + desc), and resets pagination", () => {
    // Three distinct repos so each sort key produces a deterministic order
    const repos: StubRepo[] = [
      makeRepo(1, "HDRUK", {
        name: "charlie",
        stargazers_count: 50,
        forks_count: 5,
        pushed_at: "2026-05-10T00:00:00Z",
      }),
      makeRepo(2, "HDRUK", {
        name: "alpha",
        stargazers_count: 200,
        forks_count: 1,
        pushed_at: "2026-04-01T00:00:00Z",
      }),
      makeRepo(3, "HDRUK", {
        name: "bravo",
        stargazers_count: 10,
        forks_count: 99,
        pushed_at: "2026-05-25T00:00:00Z",
      }),
    ];
    cy.intercept("GET", "https://api.github.com/users/HDRUK/repos*", { body: repos }).as("load");

    cy.visit("/");
    cy.wait("@load");

    // Default sort: pushed:desc → bravo, charlie, alpha
    cy.get('[data-testid="repo-card"]').then(($cards) => {
      const names = [...$cards].map((c) => c.getAttribute("data-repo-name"));
      expect(names).to.deep.equal(["bravo", "charlie", "alpha"]);
    });

    // Name A→Z
    cy.get('[data-testid="sort-select"]').select("name:asc");
    cy.get('[data-testid="repo-card"]').then(($cards) => {
      const names = [...$cards].map((c) => c.getAttribute("data-repo-name"));
      expect(names).to.deep.equal(["alpha", "bravo", "charlie"]);
    });

    // Name Z→A
    cy.get('[data-testid="sort-select"]').select("name:desc");
    cy.get('[data-testid="repo-card"]').then(($cards) => {
      const names = [...$cards].map((c) => c.getAttribute("data-repo-name"));
      expect(names).to.deep.equal(["charlie", "bravo", "alpha"]);
    });

    // Stars desc → alpha(200), charlie(50), bravo(10)
    cy.get('[data-testid="sort-select"]').select("stars:desc");
    cy.get('[data-testid="repo-card"]').then(($cards) => {
      const names = [...$cards].map((c) => c.getAttribute("data-repo-name"));
      expect(names).to.deep.equal(["alpha", "charlie", "bravo"]);
    });

    // Stars asc
    cy.get('[data-testid="sort-select"]').select("stars:asc");
    cy.get('[data-testid="repo-card"]').then(($cards) => {
      const names = [...$cards].map((c) => c.getAttribute("data-repo-name"));
      expect(names).to.deep.equal(["bravo", "charlie", "alpha"]);
    });

    // Forks desc → bravo(99), charlie(5), alpha(1)
    cy.get('[data-testid="sort-select"]').select("forks:desc");
    cy.get('[data-testid="repo-card"]').then(($cards) => {
      const names = [...$cards].map((c) => c.getAttribute("data-repo-name"));
      expect(names).to.deep.equal(["bravo", "charlie", "alpha"]);
    });

    // Forks asc
    cy.get('[data-testid="sort-select"]').select("forks:asc");
    cy.get('[data-testid="repo-card"]').then(($cards) => {
      const names = [...$cards].map((c) => c.getAttribute("data-repo-name"));
      expect(names).to.deep.equal(["alpha", "charlie", "bravo"]);
    });
  });

  it("changing the sort resets pagination to page 1", () => {
    const repos = Array.from({ length: 25 }, (_, i) => makeRepo(i + 1, "HDRUK"));
    cy.intercept("GET", "https://api.github.com/users/HDRUK/repos*", { body: repos }).as("load");

    cy.visit("/");
    cy.wait("@load");

    cy.get('[data-testid="page-next"]').click();
    cy.get('[data-testid="page-indicator"]').should("contain.text", "Page 2");

    cy.get('[data-testid="sort-select"]').select("name:asc");
    cy.get('[data-testid="page-indicator"]').should("contain.text", "Page 1");
  });
});
