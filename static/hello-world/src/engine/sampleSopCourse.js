export const SAMPLE_SOP_COURSE = {
  schemaVersion: '1.0.0',
  id: 'sample-refund-escalation-sop-v1',
  title: 'Customer Refund & Escalation SOP',
  summary:
    'Master refund eligibility thresholds, mandatory verification sequence, and chargeback escalation rules before handling live billing tickets.',
  source: {
    provider: 'confluence',
    documentId: 'sample-sop-demo',
    documentVersion: '1',
    sectionAnchor: 'Overview',
    excerpt: 'Built-in Praxis Demo SOP — Customer Refund & Escalation Policy',
  },
  competencies: [
    {
      id: 'comp-eligibility',
      title: 'Refund Eligibility & Tiers',
      description: 'Accurately apply dollar limits, time windows, and usage caps across customer tiers.',
    },
    {
      id: 'comp-verification',
      title: 'Mandatory Verification Sequence',
      description: 'Execute identity, ledger, usage, and Jira logging checks in exact order.',
    },
    {
      id: 'comp-fraud',
      title: 'Fraud & Chargeback Escalation',
      description: 'Identify high-risk payment disputes and escalate without unauthorized payouts.',
    },
  ],
  completionCriteria: {
    requireAllCardsViewed: true,
    minimumUnderstandingScore: 80,
  },
  levels: [
    {
      id: 'level-1',
      order: 1,
      title: 'Level 1: Policy Rules & Verification Order',
      objective: 'Verify refund limits and lock in the mandatory 4-step pre-refund sequence.',
      cards: [
        {
          id: 'card-1-briefing',
          type: 'EXPLANATION',
          competencyId: 'comp-eligibility',
          difficulty: 'foundational',
          sourceRef: {
            provider: 'confluence',
            documentId: 'sample-sop-demo',
            sectionAnchor: '2. Refund Eligibility Tiers',
            excerpt: 'Standard Self-Serve Refunds ($0–$100) are eligible within 14 days if exports < 3.',
          },
          title: 'Briefing: Refund Tiers & Hard Limits',
          bodyMarkdown:
            'Tier 1 agents may only self-approve refunds up to $100 within 14 calendar days—and only if the account has fewer than 3 project exports and fewer than 2 prior refunds in the last 90 days.',
          keyTakeaways: [
            '$0–$100: Tier 1 self-serve within 14 days (< 3 project exports).',
            '$101–$500: Within 30 days only for verified 4+ hour outages or duplicate charges (requires Tier 2 Lead sign-off).',
            '$501+: Never refunded by support—route to Finance Ops & Account Executive within 24h.',
          ],
          callout: {
            variant: 'rule',
            text: '2 or more prior refunds in 90 days automatically disqualifies an account from self-serve approval.',
          },
          assessment: {
            isGraded: false,
            maxPoints: 0,
            passingThreshold: 1,
            hintPenalty: 0,
            retryPenalty: 0,
          },
        },
        {
          id: 'card-2-quiz',
          type: 'POPUP_QUIZ',
          competencyId: 'comp-eligibility',
          difficulty: 'foundational',
          sourceRef: {
            provider: 'confluence',
            documentId: 'sample-sop-demo',
            sectionAnchor: '2. Refund Eligibility Tiers',
          },
          prompt:
            'A customer requests a $85 refund 10 days after purchase. Their account shows 4 completed project exports and 0 prior refunds. Can you approve this as Tier 1?',
          selectionMode: 'single',
          hint: 'Check both the 14-day window AND the project export usage threshold.',
          remediation: {
            explanation:
              'Even though $85 and 10 days are within limits, having 3 or more project exports disqualifies the request from self-serve approval.',
            reviewCardId: 'card-1-briefing',
          },
          options: [
            {
              id: 'opt-a',
              text: 'Yes — it is under $100 and within the 14-day window.',
              isCorrect: false,
              feedback: 'Incorrect. You missed the usage cap: accounts must have fewer than 3 project exports.',
            },
            {
              id: 'opt-b',
              text: 'No — the account exceeded the 3 project export usage threshold.',
              isCorrect: true,
              feedback: 'Correct! Both time/amount limits AND the < 3 project exports rule must be satisfied.',
            },
            {
              id: 'opt-c',
              text: 'Yes — because they have 0 prior refunds in the last 90 days.',
              isCorrect: false,
              feedback: 'Incorrect. Clean refund history does not override the 3-export usage limit.',
            },
          ],
          assessment: {
            isGraded: true,
            maxPoints: 25,
            passingThreshold: 1,
            hintPenalty: 0.15,
            retryPenalty: 0.25,
          },
        },
        {
          id: 'card-3-sequence',
          type: 'DRAG_DROP',
          competencyId: 'comp-verification',
          difficulty: 'applied',
          sourceRef: {
            provider: 'confluence',
            documentId: 'sample-sop-demo',
            sectionAnchor: '3. Mandatory Verification Sequence',
          },
          prompt: 'Arrange the 4 mandatory pre-refund verification steps in exact SOP execution order:',
          mode: 'sequence',
          hint: 'Always confirm who the requester is before inspecting private billing ledgers, and log the Jira key last.',
          remediation: {
            explanation:
              'SOP Section 3 mandates: (1) Identity 2FA check → (2) 90-day ledger check → (3) Export threshold check → (4) Log Jira ticket key in payment gateway.',
          },
          buckets: [
            { id: 'step-1', label: 'Step 1 (First)' },
            { id: 'step-2', label: 'Step 2' },
            { id: 'step-3', label: 'Step 3' },
            { id: 'step-4', label: 'Step 4 (Last)' },
          ],
          items: [
            {
              id: 'item-id',
              text: 'Verify requester identity via 2FA email or billing admin token',
              correctBucketId: 'step-1',
              feedback: 'Identity verification must always happen first.',
            },
            {
              id: 'item-ledger',
              text: 'Inspect billing ledger for prior refunds in the last 90 days',
              correctBucketId: 'step-2',
              feedback: 'Check 90-day refund frequency right after confirming identity.',
            },
            {
              id: 'item-usage',
              text: 'Confirm whether the 3 project exports threshold was exceeded',
              correctBucketId: 'step-3',
              feedback: 'Validate usage limits after checking refund eligibility history.',
            },
            {
              id: 'item-jira',
              text: 'Log the Jira ticket key in the payment gateway refund note',
              correctBucketId: 'step-4',
              feedback: 'Logging the Jira ticket key is the final audit step before submitting.',
            },
          ],
          assessment: {
            isGraded: true,
            maxPoints: 35,
            passingThreshold: 0.75,
            hintPenalty: 0.15,
            retryPenalty: 0.25,
          },
        },
      ],
    },
    {
      id: 'level-2',
      order: 2,
      title: 'Level 2: High-Risk Escalation Drill',
      objective: 'Apply policy judgment to a live billing escalation ticket.',
      cards: [
        {
          id: 'card-4-scenario',
          type: 'SCENARIO_DECISION',
          competencyId: 'comp-fraud',
          difficulty: 'advanced',
          sourceRef: {
            provider: 'confluence',
            documentId: 'sample-sop-demo',
            sectionAnchor: '4. Fraud & Chargeback Escalation Rules',
          },
          contextSetup:
            'Incoming Ticket #SUP-842: "I bought the $90 Pro plan 3 days ago (0 exports). Please refund it immediately to my new debit card because my old card was closed—otherwise I am calling my bank to file a chargeback today."',
          question: 'How do you handle this ticket according to Section 4 of the SOP?',
          hint: 'Notice two red flags: a chargeback threat AND a request to refund to a different payment card.',
          remediation: {
            explanation:
              'Never issue partial or full refunds when a chargeback is threatened or a different payout card is requested. Freeze payouts, tag SEC-BILLING-HOLD, and escalate to Risk & Compliance within 2 hours.',
          },
          choices: [
            {
              id: 'choice-refund',
              actionText: 'Approve the $90 refund immediately since it is under $100 and within 14 days.',
              outcomeQuality: 'incorrect',
              scoreMultiplier: 0,
              consequenceFeedback:
                'Policy Violation! Refunding to a different card or after a chargeback threat exposes the company to double-loss fraud.',
            },
            {
              id: 'choice-hold-escalate',
              actionText:
                'Refuse payout, freeze pending payout actions, tag SEC-BILLING-HOLD, and escalate to Risk & Compliance within 2 hours.',
              outcomeQuality: 'optimal',
              scoreMultiplier: 1.0,
              consequenceFeedback:
                'Optimal Decision! You followed every rule in Section 4 and prevented a fraudulent double-payout.',
            },
            {
              id: 'choice-partial',
              actionText: 'Offer a 50% courtesy credit to de-escalate the chargeback threat, then ask Tier 2.',
              outcomeQuality: 'acceptable_with_risk',
              scoreMultiplier: 0.4,
              consequenceFeedback:
                'Suboptimal: Section 4 explicitly forbids issuing even a partial refund when a chargeback is threatened.',
            },
          ],
          assessment: {
            isGraded: true,
            maxPoints: 40,
            passingThreshold: 1,
            hintPenalty: 0.15,
            retryPenalty: 0.25,
          },
        },
      ],
    },
  ],
};
