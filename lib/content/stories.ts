import type { Author, Story } from '@/lib/types';

const desk: Record<string, Author> = {
  ada: { name: 'Ada Nwosu', handle: 'adanwosu', role: 'Markets editor', initials: 'AN' },
  kai: { name: 'Kai Davenport', handle: 'kaidv', role: 'Solana correspondent', initials: 'KD' },
  mira: { name: 'Mira Solberg', handle: 'mirasol', role: 'Policy reporter', initials: 'MS' },
  theo: { name: 'Theo Marsh', handle: 'theomarsh', role: 'On-chain research', initials: 'TM' },
  ines: { name: 'Inés Duarte', handle: 'inesduarte', role: 'Creator economy', initials: 'ID' },
};

export const stories: Story[] = [
  {
    slug: 'bitcoin-holds-the-range-as-traders-wait-on-the-next-macro-print',
    title: 'Bitcoin holds the range as traders wait on the next macro print',
    dek: 'Spot volume is thinning into the December data window. The interesting signal is not the price — it is where the bids have moved.',
    category: 'Markets',
    verification: 'verified',
    publishedAt: '2026-12-02T08:40:00Z',
    updatedAt: '2026-12-02T09:05:00Z',
    readMinutes: 5,
    author: desk.ada,
    assets: ['BTC', 'ETH'],
    eventSlug: 'december-macro-window',
    featured: true,
    sources: [
      { publisher: 'Aggregated exchange data', title: 'Spot and perpetual order-book depth, 30-day window' },
      { publisher: 'Public network data', title: 'Exchange netflow by cohort' },
      { publisher: 'Rates desk notes', title: 'Front-end treasury futures positioning' },
    ],
    blocks: [
      {
        type: 'p',
        text: 'Bitcoin is doing the least dramatic thing a market can do: holding a range while the people who move size decide what they believe. Spot volume across major venues has drifted lower for six consecutive sessions, and the bid that mattered in November — the one sitting just under the prior breakout — has quietly stepped higher.',
      },
      {
        type: 'p',
        text: 'That combination is easy to misread. Thin volume is usually described as apathy. In practice it often means participants have moved risk into options and perps, where they can express a view without committing balance-sheet space before a macro print. The range is not empty. It is crowded with hedges.',
      },
      { type: 'h2', text: 'What the tape is actually saying' },
      {
        type: 'p',
        text: 'Three things stand out in the order-book data. First, resting bids have thickened in the middle of the range rather than at the extremes, which compresses realised volatility without removing downside risk. Second, perpetual funding has normalised after a stretch of paying shorts. Third, spot inflows to exchanges have slowed, but so have outflows — coins are not moving, which is its own kind of positioning.',
      },
      {
        type: 'quote',
        text: 'A quiet tape is not the same as a safe one. It usually means the next move is being financed somewhere you cannot see.',
        attribution: 'Desk note, digital-asset derivatives',
      },
      {
        type: 'p',
        text: 'The macro calendar matters here because crypto has spent the year trading as a high-beta expression of the same liquidity question as long-duration equities. A soft print lowers the cost of carrying risk and tends to lift the whole complex. A hot print does the opposite, and the thinner book makes the move faster in both directions.',
      },
      { type: 'h2', text: 'The levels that matter' },
      {
        type: 'list',
        items: [
          'The mid-range shelf: where bids have clustered and where stops are most exposed to a sweep.',
          'The November high: still the reference for any claim that the uptrend has resumed.',
          'Funding neutrality: the market is no longer paid to be short, which removes a mechanical bid.',
        ],
      },
      {
        type: 'p',
        text: 'For readers rather than traders, the practical takeaway is narrower. Price is a lagging indicator of conviction, and conviction right now is being expressed in derivatives and in the equity complex, not in spot. Until that changes, headlines will over-explain moves that are really about positioning.',
      },
      {
        type: 'callout',
        title: 'How this story is verified',
        text: 'Market figures are aggregated from public exchange data. The interpretation is the author’s. MOSPHER does not publish price targets and does not accept payment for coverage of any asset.',
      },
    ],
  },
  {
    slug: 'solanas-consumer-payments-stack-is-quietly-maturing',
    title: 'Solana’s consumer payments stack is quietly maturing',
    dek: 'Stablecoin settlement, sponsored fees and embedded wallets are turning “pay with crypto” from a demo into a checkout flow.',
    category: 'Solana',
    verification: 'verified',
    developing: true,
    publishedAt: '2026-12-02T06:10:00Z',
    updatedAt: '2026-12-02T09:10:00Z',
    readMinutes: 6,
    author: desk.kai,
    assets: ['SOL', 'JUP'],
    eventSlug: 'solana-consumer-stack',
    sources: [
      { publisher: 'Public chain data', title: 'Stablecoin transfer volume, 90-day window' },
      { publisher: 'Developer documentation', title: 'Fee sponsorship and session-key primitives' },
      { publisher: 'Merchant pilot briefings', title: 'Three pilot programmes, background only' },
    ],
    blocks: [
      {
        type: 'p',
        text: 'The most consequential change on Solana this quarter is not a token launch. It is that a first-time user can now complete a purchase without ever seeing a seed phrase, holding SOL for gas, or understanding what a signature is. The experience is not invisible — nothing in crypto ever is — but it has stopped being the product.',
      },
      {
        type: 'p',
        text: 'Three building blocks are converging. Fee sponsorship lets an application pay network costs on behalf of a user. Session keys let a wallet grant narrow, time-bound permissions instead of blanket access. And stablecoin settlement has become cheap enough that a sub-dollar purchase is no longer economically absurd.',
      },
      { type: 'h2', text: 'From demo to checkout' },
      {
        type: 'p',
        text: 'The pilot programmes we spoke to describe the same arc. The first version of a crypto checkout asks the user to bridge, swap and sign. The second version hides the bridge, but the user still pays two fees and waits. The third version — the one shipping now — quotes in local currency, settles in stablecoins, and abstracts the swap into a single confirmation.',
      },
      {
        type: 'quote',
        text: 'The win is not that it is on-chain. The win is that the cashier does not have to care that it is on-chain.',
        attribution: 'Payments lead at a consumer pilot, background briefing',
      },
      {
        type: 'p',
        text: 'That framing matters for how we cover the ecosystem. Transaction counts are a poor proxy for adoption when one checkout can produce four on-chain events. Stablecoin transfer volume, unique paying wallets and repeat purchase rate are better signals — and all three are up, though from a small base.',
      },
      { type: 'h2', text: 'What is still missing' },
      {
        type: 'list',
        items: [
          'Dispute handling: chargebacks have no native equivalent, and consumers notice.',
          'Merchant accounting: settlement in three assets is an operations problem, not a UX problem.',
          'Regulatory clarity: sponsorship does not solve who is responsible when funds are misdirected.',
        ],
      },
      {
        type: 'p',
        text: 'None of these are chain-level problems, which is why they are easy to ignore and expensive to defer. The teams getting traction are the ones treating payments as a compliance and support product with a crypto rail underneath, not the other way around.',
      },
      {
        type: 'callout',
        title: 'Status: developing',
        text: 'Merchant names are withheld pending confirmation. Figures will be updated as pilots publish results. Last reviewed 2 December 2026.',
      },
    ],
  },
  {
    slug: 'what-the-digital-asset-disclosure-draft-actually-says',
    title: 'What the digital-asset disclosure draft actually says',
    dek: 'Stripped of the framing war, the text is mostly about who must publish what, and when. Here is the plain reading.',
    category: 'Regulation',
    verification: 'corrected',
    publishedAt: '2026-12-01T18:20:00Z',
    updatedAt: '2026-12-02T07:30:00Z',
    corrections: [
      {
        date: '2026-12-02T07:30:00Z',
        note: 'An earlier version said the correction duty survived the second reading unchanged. The duty survived but was narrowed to material errors; the wording has been corrected and the original sentence preserved in the correction log.',
      },
      {
        date: '2026-12-01T21:10:00Z',
        note: 'Clarified that the disclosure trigger applies to public distribution, not to the technology used.',
      },
    ],
    readMinutes: 7,
    author: desk.mira,
    assets: ['BTC', 'ETH', 'SOL'],
    eventSlug: 'disclosure-framework',
    sources: [
      { publisher: 'Committee publication', title: 'Digital asset disclosure framework, draft text' },
      { publisher: 'Committee transcript', title: 'Markup session, second reading' },
      { publisher: 'Legal analysis', title: 'Two independent readings of the disclosure triggers' },
    ],
    blocks: [
      {
        type: 'p',
        text: 'Most coverage of the draft framework has focused on what it does not say. The more useful exercise is to read what it does say, because the operative language is narrower than either side of the debate suggests.',
      },
      {
        type: 'p',
        text: 'The draft establishes a disclosure trigger based on distribution to the public rather than on the technology used. A project that markets a transferable digital asset to retail buyers crosses the trigger. A project that sells to a defined set of professional counterparties does not, provided the restriction is enforced rather than described.',
      },
      { type: 'h2', text: 'Three operative provisions' },
      {
        type: 'list',
        items: [
          'A plain-language disclosure document, filed before the first public distribution and updated on material change.',
          'A named responsible person, resident in the jurisdiction, accountable for the accuracy of that document.',
          'A correction duty: material errors must be published, dated and preserved, not silently amended.',
        ],
      },
      {
        type: 'p',
        text: 'The correction duty is the provision worth watching. It converts “we updated the docs” into a public record, and it is the part most likely to be softened in the next reading. It is also the part that would most change behaviour, because it makes the cost of overstating a claim permanent.',
      },
      {
        type: 'quote',
        text: 'The draft does not ask whether an asset is a security. It asks whether a buyer was given enough to make a decision, and who signed their name to it.',
        attribution: 'Policy counsel, reading of the draft text',
      },
      {
        type: 'p',
        text: 'For token issuers, the practical work is unglamorous: an inventory of public statements, a map of who approved them, and a process for correcting the record. For exchanges, the exposure is distribution — listing an asset is not the trigger, but promoting it to retail may be.',
      },
      {
        type: 'callout',
        title: 'Status: confirmed draft, not law',
        text: 'This is a committee draft. It has no legal effect until enacted. We will annotate changes between readings rather than rewrite this piece.',
      },
    ],
  },
  {
    slug: 'stablecoin-float-hits-a-high-as-treasury-yields-drift',
    title: 'Stablecoin float hits a high as treasury yields drift',
    dek: 'Issuance is up, but the composition has shifted. That tells you more about where liquidity is sitting than about demand for crypto.',
    category: 'Markets',
    verification: 'verified',
    developing: true,
    publishedAt: '2026-12-01T11:05:00Z',
    updatedAt: '2026-12-01T16:40:00Z',
    readMinutes: 4,
    author: desk.ada,
    assets: ['ETH', 'SOL'],
    eventSlug: 'december-macro-window',
    sources: [
      { publisher: 'Issuer attestations', title: 'Circulating supply and reserve composition' },
      { publisher: 'Public chain data', title: 'Stablecoin transfers by chain, 30-day window' },
    ],
    blocks: [
      {
        type: 'p',
        text: 'Aggregate stablecoin supply has printed a new high, and the headline writes itself: dry powder is stacking up. The detail is less exciting. Most of the net issuance sits in wallets that have not moved in thirty days, and the chains gaining share are the ones where settlement is cheapest, not the ones with the most activity.',
      },
      {
        type: 'p',
        text: 'Treasury yields drifting lower changes the opportunity cost of holding a dollar token. When the risk-free alternative pays less, a stablecoin that can be deployed in a week starts to look like a call option rather than a parking spot. That is a slow reallocation, not a switch.',
      },
      { type: 'h2', text: 'What would confirm the bullish read' },
      {
        type: 'list',
        items: [
          'Rising transfer volume from dormant wallets, not just rising balances.',
          'Stablecoin inflows to venues outpacing outflows for more than two weeks.',
          'New wallet creation with a first on-chain action, rather than a first deposit.',
        ],
      },
      {
        type: 'p',
        text: 'Until at least two of those show up, the honest description is a larger float with a similar velocity. That is a market with more fuel and no ignition. It is not nothing — it shortens the fuse on any surprise — but it is not a directional signal on its own.',
      },
    ],
  },
  {
    slug: 'on-chain-lending-desks-are-rebuilding-risk-controls',
    title: 'On-chain lending desks are rebuilding risk controls',
    dek: 'After a year of parameter fights, the interesting innovation is boring: better liquidation curves and human-readable risk limits.',
    category: 'On-chain',
    verification: 'verified',
    publishedAt: '2026-11-30T15:45:00Z',
    updatedAt: '2026-11-30T18:05:00Z',
    readMinutes: 5,
    author: desk.theo,
    assets: ['ETH', 'SOL', 'PYTH'],
    eventSlug: 'lending-risk-rebuild',
    sources: [
      { publisher: 'Governance archives', title: 'Risk parameter proposals, four lending venues' },
      { publisher: 'Public chain data', title: 'Liquidation events and oracle update latency' },
      { publisher: 'Risk contributor interviews', title: 'Three contributors, on the record' },
    ],
    blocks: [
      {
        type: 'p',
        text: 'The first generation of on-chain lending competed on capital efficiency. The second generation is competing on the quality of its bad days. Risk contributors at four venues describe the same shift: parameters that were once set to maximise utilisation are now set to survive a specific stress scenario, and the scenario is written down before the parameter is chosen.',
      },
      {
        type: 'p',
        text: 'Two changes stand out. Liquidation curves are being smoothed so that a single oracle print cannot cascade through a market. And risk limits are being expressed in plain language — a maximum percentage of supply in one asset, a maximum drawdown assumption — instead of only as immutable numbers in a governance forum.',
      },
      {
        type: 'quote',
        text: 'If a borrower cannot explain the risk they are taking in one sentence, the parameter is too clever.',
        attribution: 'Risk contributor, lending venue',
      },
      {
        type: 'p',
        text: 'This is less exciting than a new primitive and more important. Markets that survive their worst hour attract the capital that cannot afford to lose one. The venues doing this work are not advertising it, which is a decent sign that it is real.',
      },
    ],
  },
  {
    slug: 'the-creator-economy-is-learning-to-price-trust',
    title: 'The creator economy is learning to price trust',
    dek: 'Reputation used to be a vanity metric. In crypto media it is becoming collateral — with all the awkward incentives that implies.',
    category: 'Creators',
    verification: 'unverified',
    developing: true,
    publishedAt: '2026-11-29T09:30:00Z',
    updatedAt: '2026-12-01T12:15:00Z',
    readMinutes: 6,
    author: desk.ines,
    assets: ['SOL'],
    eventSlug: 'creator-rails',
    sources: [
      { publisher: 'Creator interviews', title: 'Eight independent researchers and writers' },
      { publisher: 'Platform payout data', title: 'Aggregate, anonymised payout ranges' },
    ],
    blocks: [
      {
        type: 'p',
        text: 'Ask an independent crypto researcher how they get paid and you will usually hear a version of the same story: a mix of retainers, bounties, and the occasional sponsored post that pays for the quiet months. The work is real. The business model is improvised.',
      },
      {
        type: 'p',
        text: 'On-chain payouts change the mechanics of that improvisation. A publication can split revenue with contributors automatically, and a reader can verify that a payment happened. That does not create trust by itself. It makes trust auditable, which is a different and more useful thing.',
      },
      { type: 'h2', text: 'The incentive problem nobody wants to name' },
      {
        type: 'p',
        text: 'If reputation becomes collateral, then the people with the most reputation have the most to lose from publishing something inconvenient. The healthy version of this system pays for corrections and pays for verification, not only for attention. The unhealthy version turns every byline into a bond that only ever rewards agreement.',
      },
      {
        type: 'quote',
        text: 'We do not need another way to tip a writer. We need a way to pay for the week they spent checking the thing that turned out not to be true.',
        attribution: 'Independent researcher, on background',
      },
      {
        type: 'p',
        text: 'That is the design question MOSPHER is working through in its own creator programme: how to make verification legible without making it performative, and how to pay for the work that does not produce a headline. We do not have a finished answer. We do think it is the right question.',
      },
    ],
  },
  {
    slug: 'liquidity-not-narrative-is-driving-this-cycles-winners',
    title: 'Liquidity, not narrative, is driving this cycle’s winners',
    dek: 'Every cycle has a story. The assets that outperform usually have a market structure that lets the story travel.',
    category: 'Markets',
    verification: 'verified',
    publishedAt: '2026-11-28T14:15:00Z',
    updatedAt: '2026-11-28T16:50:00Z',
    readMinutes: 5,
    author: desk.ada,
    assets: ['BTC', 'SOL', 'JUP'],
    sources: [
      { publisher: 'Exchange data', title: 'Depth, spreads and venue concentration' },
      { publisher: 'Public chain data', title: 'DEX routing share and failure rates' },
    ],
    blocks: [
      {
        type: 'p',
        text: 'The tempting explanation for any outperformance is that the market finally understood the story. The more durable explanation is that the asset’s structure made it easy to express that story with size. Depth, borrow availability, and a reliable venue are not footnotes. They are the distribution layer for a narrative.',
      },
      {
        type: 'p',
        text: 'This is why some genuinely interesting projects trade flat while thinner ones with better market structure run. It is also why the correction is usually violent: when the structure is the bid, the bid leaves when the structure does.',
      },
      {
        type: 'quote',
        text: 'Liquidity is a promise that someone will take the other side. Narratives do not take the other side.',
        attribution: 'Market structure researcher',
      },
      {
        type: 'p',
        text: 'For our coverage, that means treating venue concentration and depth as first-class facts, not as a data appendix. A story about adoption that ignores where the asset actually trades is only half reported.',
      },
    ],
  },
  {
    slug: 'validator-economics-after-the-latest-network-upgrade',
    title: 'Validator economics after the latest network upgrade',
    dek: 'The upgrade lowered the cost of block space. It did not answer the question of who pays for the network’s redundancy.',
    category: 'Infrastructure',
    verification: 'unverified',
    developing: true,
    publishedAt: '2026-11-27T10:00:00Z',
    updatedAt: '2026-11-30T08:20:00Z',
    readMinutes: 7,
    author: desk.theo,
    assets: ['SOL'],
    eventSlug: 'solana-consumer-stack',
    sources: [
      { publisher: 'Validator operator interviews', title: 'Five operators across three regions' },
      { publisher: 'Public chain data', title: 'Stake distribution and commission trends' },
    ],
    blocks: [
      {
        type: 'p',
        text: 'Cheaper block space is an unambiguous win for applications and an ambiguous one for the operators who provide it. The upgrade reduced the marginal cost of inclusion, but the fixed cost of running reliable infrastructure — monitoring, geographic redundancy, incident response — has not moved.',
      },
      {
        type: 'p',
        text: 'Operators describe a widening spread between the best and worst run validators. The top quartile is investing in tooling and charging for reliability. The long tail is competing on commission and underinvesting in the thing that makes the network resilient.',
      },
      {
        type: 'list',
        items: [
          'Commission compression continues, but at a slower pace than last year.',
          'Delegators are beginning to ask about uptime, not only yield.',
          'Regional concentration remains the least-priced risk in the system.',
        ],
      },
      {
        type: 'p',
        text: 'The policy question is whether redundancy should be paid for explicitly or subsidised implicitly by operators who care about the network. Both happen today. Only one of them survives a downturn.',
      },
    ],
  },
  {
    slug: 'miner-treasuries-are-becoming-the-marginal-bitcoin-seller',
    title: 'Miner treasuries are becoming the marginal Bitcoin seller',
    dek: 'The coins held by mining companies are no longer a passive reserve. They are the supply that meets every rally.',
    category: 'Bitcoin',
    verification: 'verified',
    publishedAt: '2026-12-02T05:20:00Z',
    updatedAt: '2026-12-02T08:00:00Z',
    readMinutes: 5,
    author: desk.ada,
    assets: ['BTC'],
    eventSlug: 'december-macro-window',
    sources: [
      { publisher: 'Public company filings', title: 'Quarterly treasury disclosures, six listed miners' },
      { publisher: 'Public chain data', title: 'Miner wallet outflows, 90-day window' },
      { publisher: 'Hashrate index', title: 'Production cost estimates by fleet' },
    ],
    blocks: [
      {
        type: 'p',
        text: 'The market still talks about miner selling as a stress signal: coins leave treasuries when the weakest operators are forced to raise cash. That framing is out of date. The larger miners now manage treasuries like a trading desk, and their sales are increasingly the supply that meets demand on the way up.',
      },
      {
        type: 'p',
        text: 'Filings from six listed miners show a similar pattern. Production is being sold closer to the spot price rather than held through the cycle, while a smaller reserve is kept for liquidity. The result is a steadier flow of coins into the market and a smaller overhang in a drawdown.',
      },
      { type: 'h2', text: 'Why the change matters' },
      {
        type: 'list',
        items: [
          'The marginal seller is now a price-sensitive operator, not a distressed one.',
          'Treasury policy is disclosed quarterly, giving the market a slower but more reliable signal.',
          'A smaller reserve cuts tail risk but also removes the “miners are hoarding” bid.',
        ],
      },
      {
        type: 'p',
        text: 'For price structure, the implication is narrower than either bull or bear framing suggests. A steady seller caps violent upside; it also makes the market less vulnerable to a forced liquidation cascade. That is a different distribution of volatility, not a directional call.',
      },
      {
        type: 'callout',
        title: 'How this story is verified',
        text: 'Treasury figures come from public filings. Wallet flows are aggregated from public chain data. The interpretation is the author’s and does not constitute investment advice.',
      },
    ],
  },
  {
    slug: 'ethereums-blob-market-is-pricing-blockspace-like-a-utility',
    title: 'Ethereum’s blob market is pricing blockspace like a utility',
    dek: 'Rollups got cheap data. The next fight is over who pays for the base layer when the subsidy ends.',
    category: 'Ethereum',
    verification: 'verified',
    publishedAt: '2026-12-01T15:40:00Z',
    updatedAt: '2026-12-02T06:55:00Z',
    readMinutes: 6,
    author: desk.theo,
    assets: ['ETH'],
    eventSlug: 'lending-risk-rebuild',
    sources: [
      { publisher: 'Public chain data', title: 'Blob fees and rollup posting behaviour, 60-day window' },
      { publisher: 'Protocol documentation', title: 'Blob parameter and fee-market specification' },
      { publisher: 'Rollup operator interviews', title: 'Three teams, on the record' },
    ],
    blocks: [
      {
        type: 'p',
        text: 'The blob market was designed to make rollup data cheap. It worked. The interesting question now is what happens when the fee market stops being effectively free and rollups have to treat data availability as a line item rather than a rounding error.',
      },
      {
        type: 'p',
        text: 'Operators describe the same tension. Cheap blobs make it easy to launch a chain and hard to build a durable business around one. When fees rise, the rollups with real usage can absorb the cost. The ones subsidising activity to attract deposits discover that their unit economics were never unit economics at all.',
      },
      { type: 'h2', text: 'A utility with a volatile input' },
      {
        type: 'p',
        text: 'Blockspace is behaving like a utility with a wholesale price that clears in bursts. That is good for efficiency and uncomfortable for anyone who modelled the base layer as a fixed cost. The market is not yet pricing that distinction, because most rollup tokens still trade on activity rather than margin.',
      },
      {
        type: 'quote',
        text: 'Cheap data is a customer-acquisition strategy until it becomes a cost of goods sold. Then it is just a business.',
        attribution: 'Rollup operator, on the record',
      },
      {
        type: 'p',
        text: 'For ETH, the read is not a simple fee-burn story. The base layer captures value when blockspace is scarce and when the applications above it can pass the cost through. That is a slower, more cyclical thesis than the one sold during the last upgrade cycle.',
      },
    ],
  },
  {
    slug: 'perp-dexs-are-taking-the-derivatives-desk-lunch',
    title: 'Perp DEXs are taking the derivatives desk’s lunch',
    dek: 'On-chain perpetuals are no longer a retail curiosity. The volume is real; the risk controls are the open question.',
    category: 'DeFi',
    verification: 'unverified',
    developing: true,
    publishedAt: '2026-11-30T13:10:00Z',
    updatedAt: '2026-12-02T07:45:00Z',
    readMinutes: 5,
    author: desk.kai,
    assets: ['SOL', 'JUP'],
    eventSlug: 'solana-consumer-stack',
    sources: [
      { publisher: 'Public chain data', title: 'Perp venue volume and open interest, 30-day window' },
      { publisher: 'Venue documentation', title: 'Margin, oracle and liquidation design' },
      { publisher: 'Market-maker briefings', title: 'Two desks, background only' },
    ],
    blocks: [
      {
        type: 'p',
        text: 'The pitch for on-chain perpetuals used to be ideological: self-custody, transparent funding, no account gate. The product now competes on the things a derivatives desk actually cares about — latency, margin efficiency and the ability to hedge size without moving the book.',
      },
      {
        type: 'p',
        text: 'Volume on Solana-based perp venues has grown faster than the rest of the DEX complex, and the mix is shifting from small retail tickets toward market makers running delta-neutral strategies. That is a healthier sign than raw volume, because it means the venue is being used as infrastructure rather than a casino.',
      },
      {
        type: 'list',
        items: [
          'Open interest is concentrated in two venues, which makes the system less diversified than the headline count suggests.',
          'Oracle latency remains the most important risk parameter, and the least visible to users.',
          'Revenue is increasingly fee-based rather than token-incentive-based, a necessary step toward durability.',
        ],
      },
      {
        type: 'callout',
        title: 'Status: unverified',
        text: 'Two market makers briefed us on condition that their names were withheld. Volume figures are public, but the claim that professional flow now exceeds retail flow is not independently confirmed. We are treating it as a developing question, not a conclusion.',
      },
    ],
  },
  {
    slug: 'what-a-proving-market-actually-changes',
    title: 'What a proving market actually changes',
    dek: 'Zero-knowledge proofs are becoming a commodity input. The winners will be the teams that make them boring.',
    category: 'Technology',
    verification: 'verified',
    publishedAt: '2026-11-29T16:25:00Z',
    updatedAt: '2026-11-30T10:10:00Z',
    readMinutes: 6,
    author: desk.theo,
    assets: ['ETH', 'SOL'],
    eventSlug: 'lending-risk-rebuild',
    sources: [
      { publisher: 'Protocol documentation', title: 'Proving system specifications and benchmarks' },
      { publisher: 'Developer interviews', title: 'Four teams shipping production proving pipelines' },
      { publisher: 'Public repositories', title: 'Benchmark reproductions and cost data' },
    ],
    blocks: [
      {
        type: 'p',
        text: 'A proving market sounds like a market for proofs. It is more useful to think of it as a market for computation: someone else runs the expensive part of a cryptographic pipeline, and the application buys the result. That reframing explains why the technology is starting to disappear into the stack.',
      },
      {
        type: 'p',
        text: 'The teams getting traction are not selling “ZK” as a feature. They are selling predictable latency and a bill the application can forecast. Proving costs are still volatile, but the interfaces are stabilising, and that is the point at which a primitive stops being a differentiator and becomes infrastructure.',
      },
      {
        type: 'quote',
        text: 'The winning product is not a proof. It is a service-level agreement for a proof you never have to think about.',
        attribution: 'Infrastructure engineer, on the record',
      },
      {
        type: 'p',
        text: 'That is good news for applications and less good news for anyone whose pitch is the proof itself. The durable margin sits in orchestration, reliability and cost control, not in the math. It is the same pattern that turned cloud compute from a research project into a utility.',
      },
    ],
  },
  {
    slug: 'the-liquidity-map-behind-this-quarters-rallies',
    title: 'The liquidity map behind this quarter’s rallies',
    dek: 'The assets that moved most were not the ones with the best story. They were the ones where a large order could actually get filled.',
    category: 'Analysis',
    verification: 'verified',
    publishedAt: '2026-11-28T09:05:00Z',
    updatedAt: '2026-11-28T13:30:00Z',
    readMinutes: 6,
    author: desk.ada,
    assets: ['BTC', 'ETH', 'SOL'],
    eventSlug: 'december-macro-window',
    sources: [
      { publisher: 'Exchange data', title: 'Order-book depth and venue concentration' },
      { publisher: 'Public chain data', title: 'DEX routing share and settlement volume' },
      { publisher: 'Desk notes', title: 'Execution colour from three venues' },
    ],
    blocks: [
      {
        type: 'p',
        text: 'Every quarter produces a story about why one asset outperformed another. The stories are usually better than the data. A more reliable explanation is that the winner had a market structure that let the story travel: enough depth to absorb size, a reliable borrow, and a venue where the price did not gap on every print.',
      },
      {
        type: 'p',
        text: 'This quarter’s leaders share a common profile. Their order books are deeper relative to circulating supply, their funding markets are liquid, and their routing is concentrated in venues that professional desks already use. The laggards are not necessarily worse projects. They are harder to express with size.',
      },
      { type: 'h2', text: 'What the map shows' },
      {
        type: 'list',
        items: [
          'Depth, not market cap, is the better predictor of a sustained move.',
          'Venue concentration cuts both ways: it supports execution and amplifies a single venue’s outage.',
          'The strongest signal is a rising share of professional flow, not a rising follower count.',
        ],
      },
      {
        type: 'p',
        text: 'The practical lesson for readers is to treat liquidity as a fact about a market, not a footnote to a narrative. It determines which stories can be acted on and which remain interesting but untradeable. That distinction is not cynical; it is the difference between analysis and a press release.',
      },
    ],
  },
];

export const storyBySlug = (slug: string) => stories.find((story) => story.slug === slug);

export const featuredStory = stories.find((story) => story.featured) ?? stories[0];

export const storyCategories = [
  'All',
  'Markets',
  'Bitcoin',
  'Ethereum',
  'Solana',
  'DeFi',
  'Technology',
  'Regulation',
  'Analysis',
  'On-chain',
  'Creators',
  'Infrastructure',
] as const;

export const storiesByCategory = (category: string) =>
  stories.filter((story) => story.category === category);

export const relatedStories = (story: Story, limit = 3) =>
  stories
    .filter((candidate) => candidate.slug !== story.slug)
    .sort((a, b) => {
      const score = (s: Story) =>
        (s.category === story.category ? 2 : 0) +
        s.assets.filter((asset) => story.assets.includes(asset)).length;
      return score(b) - score(a);
    })
    .slice(0, limit);
