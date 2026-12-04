import { EntityOS } from '/js/entityos.module.class-1.0.0.js';

const eos = new EntityOS();

// dSOCIETY | LEARN-BY-EXAMPLE

// Getting a "foot-hold" on formal verification with Lean 4.

// Testing checks the inputs you happen to try.
// Checking every input only works while the inputs are few.
// A proof covers every input, for every size.

// The example is modular addition: the arithmetic that lattice cryptography is built from.
// q = 3329 is the modulus used by ML-KEM (FIPS 203) - see the Matrix tab.

// The Lean 4 code below was checked with Lean v4.37.0-rc2 at https://live.lean-lang.org
// The page shows Lean's result; it does not run Lean in the browser.
// Open the "Run it in the Lean 4 web editor" link to check it yourself.

// Code is free to use.
// It is only provided as to aid learning.

const leanQ = 3329;
const leanRandomTests = 1000;
const leanVersion = 'Lean v4.37.0-rc2';

const leanImplementations =
{
	correct:
	{
		name: 'addMod',
		code: function (q, a, b)
		{
			return (a + b >= q) ? (a + b - q) : (a + b);
		},
		js:
		[
			'function addMod(q, a, b)',
			'{',
			'    return (a + b >= q) ? (a + b - q) : (a + b);',
			'}'
		].join('\n'),
		lean:
		[
			'-- addMod: add two numbers already reduced mod q',
			'def addMod (q a b : Nat) : Nat :=',
			'  if a + b ≥ q then a + b - q else a + b',
			'',
			'-- 1. The result is always reduced: it stays below q',
			'theorem addMod_lt (q a b : Nat) (ha : a < q) (hb : b < q) :',
			'    addMod q a b < q := by',
			'  unfold addMod',
			'  split <;> omega',
			'',
			'-- 2. The result is exactly (a + b) mod q',
			'theorem addMod_eq (q a b : Nat) (ha : a < q) (hb : b < q) :',
			'    addMod q a b = (a + b) % q := by',
			'  unfold addMod',
			'  split',
			'  next h => rw [Nat.mod_eq_sub_mod h, Nat.mod_eq_of_lt (by omega : a + b - q < q)]',
			'  next h => rw [Nat.mod_eq_of_lt (by omega : a + b < q)]',
			'',
			'-- Checking every input for one small q is what `decide` does',
			'example : ∀ a < 17, ∀ b < 17, addMod 17 a b = (a + b) % 17 := by decide'
		].join('\n'),
		leanMessages: 'No messages.',
		proved: true
	},
	bug:
	{
		name: 'addModBug',
		code: function (q, a, b)
		{
			return (a + b > q) ? (a + b - q) : (a + b);
		},
		js:
		[
			'function addModBug(q, a, b)',
			'{',
			'    return (a + b > q) ? (a + b - q) : (a + b);',
			'}'
		].join('\n'),
		lean:
		[
			'-- addModBug: the same code, with > where ≥ belongs',
			'def addModBug (q a b : Nat) : Nat :=',
			'  if a + b > q then a + b - q else a + b',
			'',
			'-- The same proof now fails: Lean will not accept it',
			'theorem addModBug_lt (q a b : Nat) (ha : a < q) (hb : b < q) :',
			'    addModBug q a b < q := by',
			'  unfold addModBug',
			'  split <;> omega',
			'',
			"-- Lean's counterexample, run for q = 3329",
			'#eval addModBug 3329 1 3328'
		].join('\n'),
		leanMessages:
		[
			'9:12 error:',
			'omega could not prove the goal:',
			'a possible counterexample may satisfy the constraints',
			'  d ≥ 1',
			'  c ≥ 0',
			'  c ≥ 1',
			'  c + d ≥ 0',
			'where',
			' c := ↑a',
			' d := ↑b',
			'',
			'12:0 info:',
			'3329'
		].join('\n'),
		proved: false
	}
};

const leanStyle =
{
	panel: 'background-color:rgba(0,0,0,0.7); border-radius: 6px; padding:16px;',
	label: 'color:#e8d5cf;',
	value: 'font-family: PT Mono, monospace; font-size: 1rem; color:#baadab; word-break: normal; overflow-wrap: anywhere;',
	pre: 'font-family: PT Mono, monospace; font-size: 1rem; color:#baadab; white-space: pre; overflow-x: auto; word-break: normal;',
	pass: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
	fail: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>'
};

eos.add(
[
	{
		name: 'learn-cryptography-lean-verify',
		code: function ()
		{
			console.log('Step 1 | Code & Specification.');

			const implementationID = eos.get(
			{
				scope: 'learn-cryptography-lean',
				context: 'implementation',
				valueDefault: 'correct'
			});

			const implementation = leanImplementations[implementationID] || leanImplementations.correct;
			const totalInputs = leanQ * leanQ;

			// Step 2: test a sample of random inputs

			let randomResult = learnLeanRandomTests(implementation, leanQ, leanRandomTests);

			eos.set(
			{
				scope: 'learn-cryptography-lean',
				context: 'state',
				value:
				{
					implementationID: implementationID,
					random: randomResult
				}
			});

			console.table(randomResult);

			var learnLeanView = eos.view();

			learnLeanView.add(
			[
				'<div style="', leanStyle.panel, '" class="w-md-100 mt-2 mb-4">',
					'<h4 class="fw-bold mb-3 mt-1">Step 1 | Code & Specification (', implementation.name, ', q = ', learnLeanNumber(leanQ), ')</h4>',
					'<div class="" style="', leanStyle.label, '">Implementation (JavaScript)</div>',
					'<pre style="', leanStyle.pre, '" class="mb-1">', learnLeanEscape(implementation.js), '</pre>',
					'<div class="" style="', leanStyle.label, '">Specification</div>',
					'<div style="', leanStyle.value, '" class="mb-1">',
						'For every q, and every a and b below q: ', implementation.name, '(q, a, b) is below q, and equals (a + b) mod q.',
					'</div>',
					'<div class="" style="', leanStyle.label, '">Inputs for q = ', learnLeanNumber(leanQ), '</div>',
					'<div style="', leanStyle.value, '" class="mb-1">',
						learnLeanNumber(leanQ), ' × ', learnLeanNumber(leanQ), ' = ', learnLeanNumber(totalInputs), ' pairs of a and b',
					'</div>',
					'<div class="" style="', leanStyle.label, '">Why this function</div>',
					'<div style="', leanStyle.value, '" class="mb-1">',
						'Lattice cryptography (see the Matrix tab) is built from additions and multiplications mod q. ',
						'ML-KEM uses q = 3,329. If this step is wrong, keys and ciphertexts break without any error.',
					'</div>',
				'</div>'
			]);

			learnLeanView.add(
			[
				'<div style="', leanStyle.panel, '" class="w-md-100 mt-2 mb-4">',
					'<h4 class="fw-bold mb-3 mt-1">Step 2 | Test ', learnLeanNumber(leanRandomTests), ' Random Inputs</h4>',
					'<div class="" style="', leanStyle.label, '">Result</div>',
					'<div class="mb-1 fw-bold ', (randomResult.failed == 0 ? 'text-success' : 'text-danger'), '" style="display:flex; align-items:center; gap:8px;">',
						(randomResult.failed == 0 ? leanStyle.pass : leanStyle.fail),
						learnLeanNumber(randomResult.passed), ' passed, ', learnLeanNumber(randomResult.failed), ' failed',
					'</div>',
					'<div class="" style="', leanStyle.label, '">Coverage</div>',
					'<div style="', leanStyle.value, '" class="mb-1">',
						learnLeanNumber(randomResult.run), ' of ', learnLeanNumber(totalInputs), ' possible inputs (',
						learnLeanPercent(randomResult.run / totalInputs), ')',
					'</div>'
			]);

			if (randomResult.failed == 0)
			{
				learnLeanView.add(
				[
					'<div class="" style="', leanStyle.label, '">So is the code correct?</div>',
					'<div style="', leanStyle.value, '" class="mb-1">',
						'Testing cannot say. It only checked the inputs it happened to pick.',
					'</div>'
				]);
			}
			else
			{
				learnLeanView.add(
				[
					'<div class="" style="', leanStyle.label, '">First failure</div>',
					'<div style="', leanStyle.value, '" class="mb-1">',
						'a = ', learnLeanNumber(randomResult.firstFailure.a), ', b = ', learnLeanNumber(randomResult.firstFailure.b),
						' → ', learnLeanNumber(randomResult.firstFailure.result), ' (expected ', learnLeanNumber(randomResult.firstFailure.expected), ')',
					'</div>',
					'<div class="" style="', leanStyle.label, '">Lucky</div>',
					'<div style="', leanStyle.value, '" class="mb-1">',
						'Random testing found it this time. Run it again: most runs of ', learnLeanNumber(leanRandomTests), ' tests miss this bug.',
					'</div>'
				]);
			}

			learnLeanView.add(
			[
				'</div>',
				'<button type="button" class="btn btn-sm btn-outline-primary text-light entityos-click mb-2"',
					' data-controller="learn-cryptography-lean-exhaustive" style="width: 200px;">',
					'Check Every Input',
				'</button>',
				'<div id="learn-cryptography-lean-exhaustive-view"></div>'
			]);

			learnLeanView.render('#learn-cryptography-lean-view');
		}
	},
	{
		name: 'learn-cryptography-lean-exhaustive',
		code: function ()
		{
			console.log('Step 3 | Check every input.');

			let state = eos.get(
			{
				scope: 'learn-cryptography-lean',
				context: 'state'
			});

			if (state == undefined) {return}

			const implementation = leanImplementations[state.implementationID];

			let exhaustiveResult = learnLeanExhaustive(implementation, leanQ);

			state.exhaustive = exhaustiveResult;

			eos.set(
			{
				scope: 'learn-cryptography-lean',
				context: 'state',
				value: state
			});

			console.table(exhaustiveResult);

			var learnLeanExhaustiveView = eos.view();

			learnLeanExhaustiveView.add(
			[
				'<div style="', leanStyle.panel, '" class="w-md-100 mt-2 mb-4">',
					'<h4 class="fw-bold mb-3 mt-1">Step 3 | Check Every Input (q = ', learnLeanNumber(leanQ), ')</h4>',
					'<div class="" style="', leanStyle.label, '">Checked</div>',
					'<div style="', leanStyle.value, '" class="mb-1">',
						learnLeanNumber(exhaustiveResult.checked), ' pairs in ', learnLeanNumber(exhaustiveResult.milliseconds), ' ms',
					'</div>',
					'<div class="" style="', leanStyle.label, '">Result</div>',
					'<div class="mb-1 fw-bold ', (exhaustiveResult.failed == 0 ? 'text-success' : 'text-danger'), '" style="display:flex; align-items:center; gap:8px;">',
						(exhaustiveResult.failed == 0 ? leanStyle.pass : leanStyle.fail),
						learnLeanNumber(exhaustiveResult.failed), ' failed',
					'</div>'
			]);

			if (exhaustiveResult.failed != 0)
			{
				learnLeanExhaustiveView.add(
				[
					'<div class="" style="', leanStyle.label, '">First failure</div>',
					'<div style="', leanStyle.value, '" class="mb-1">',
						'a = ', learnLeanNumber(exhaustiveResult.firstFailure.a), ', b = ', learnLeanNumber(exhaustiveResult.firstFailure.b),
						' → ', learnLeanNumber(exhaustiveResult.firstFailure.result), ' (expected ', learnLeanNumber(exhaustiveResult.firstFailure.expected), ')',
					'</div>',
					'<div class="" style="', leanStyle.label, '">Where the bug hides</div>',
					'<div style="', leanStyle.value, '" class="mb-1">',
						'Only when a + b is exactly q: ', learnLeanNumber(exhaustiveResult.failed), ' of ', learnLeanNumber(exhaustiveResult.checked),
						' inputs (', learnLeanPercent(exhaustiveResult.failed / exhaustiveResult.checked), '). ',
						'A run of ', learnLeanNumber(leanRandomTests), ' random tests misses it about ',
						Math.round(100 * Math.pow(1 - (exhaustiveResult.failed / exhaustiveResult.checked), leanRandomTests)), '% of the time.',
					'</div>'
				]);
			}

			learnLeanExhaustiveView.add(
			[
					'<div class="" style="', leanStyle.label, '">The limit</div>',
					'<div style="', leanStyle.value, '" class="mb-1">',
						'This is proof by exhaustion, the idea behind Lean\'s decide tactic. ',
						'It only covers q = ', learnLeanNumber(leanQ), '. ',
						'For a different q, or 64-bit numbers (2^128 pairs), checking everything is out of reach. That needs a proof.',
					'</div>',
				'</div>',
				'<button type="button" class="btn btn-sm btn-outline-primary text-light entityos-click mb-2"',
					' data-controller="learn-cryptography-lean-prove" style="width: 200px;">',
					'Prove It in Lean',
				'</button>',
				'<div id="learn-cryptography-lean-prove-view"></div>'
			]);

			learnLeanExhaustiveView.render('#learn-cryptography-lean-exhaustive-view');
		}
	},
	{
		name: 'learn-cryptography-lean-prove',
		code: function ()
		{
			console.log('Step 4 | Lean 4 proof.');

			let state = eos.get(
			{
				scope: 'learn-cryptography-lean',
				context: 'state'
			});

			if (state == undefined) {return}

			const implementation = leanImplementations[state.implementationID];
			const leanEditorURL = 'https://live.lean-lang.org/#code=' + encodeURIComponent(implementation.lean);

			const record =
			{
				function: implementation.name,
				q: leanQ,
				randomTests: {run: state.random.run, failed: state.random.failed},
				everyInput: (state.exhaustive != undefined ? {checked: state.exhaustive.checked, failed: state.exhaustive.failed} : 'not run'),
				lean: (implementation.proved ? 'proved for every q, a, b' : 'proof rejected'),
				checkedWith: leanVersion
			}

			console.log(record);

			var learnLeanProveView = eos.view();

			learnLeanProveView.add(
			[
				'<div style="', leanStyle.panel, '" class="w-md-100 mt-2 mb-4">',
					'<h4 class="fw-bold mb-3 mt-1">Step 4 | Lean 4 Proof (every q, a and b)</h4>',
					'<div class="" style="', leanStyle.label, '">Lean 4</div>',
					'<pre style="', leanStyle.pre, '" class="mb-1">', learnLeanEscape(implementation.lean), '</pre>',
					'<div class="" style="', leanStyle.label, '">Lean says (', leanVersion, ')</div>',
					'<pre style="', leanStyle.pre, '" class="mb-1">', learnLeanEscape(implementation.leanMessages), '</pre>',
					'<div class="" style="', leanStyle.label, '">Result</div>'
			]);

			if (implementation.proved)
			{
				learnLeanProveView.add(
				[
					'<div class="mb-1 fw-bold text-success" style="display:flex; align-items:center; gap:8px;">',
						leanStyle.pass, 'Proved: Lean\'s kernel accepted both theorems.',
					'</div>',
					'<div style="', leanStyle.value, '" class="mb-1">',
						'They hold for every natural number q, a and b: infinitely many inputs, not one of them tested. ',
						'The tactics did the work: unfold opens the definition, split takes each branch of the if, ',
						'omega settles the linear arithmetic, and rw applies two library facts about mod.',
					'</div>'
				]);
			}
			else
			{
				learnLeanProveView.add(
				[
					'<div class="mb-1 fw-bold text-danger" style="display:flex; align-items:center; gap:8px;">',
						leanStyle.fail, 'Not proved: Lean rejected the theorem.',
					'</div>',
					'<div style="', leanStyle.value, '" class="mb-1">',
						'In the else branch a + b ≤ q, but the theorem needs a + b < q, so it fails when a + b = q. ',
						'omega replaced q with a + b and reports what is left: any a ≥ 1 and b ≥ 1 (c and d) is a counterexample. ',
						'The #eval confirms it: addModBug 3329 1 3328 returns 3329, which is not below q. ',
						'Lean found the bug without being shown a single test case.',
					'</div>'
				]);
			}

			learnLeanProveView.add(
			[
					'<div class="mt-2" style="', leanStyle.label, '">Try it yourself</div>',
					'<div style="', leanStyle.value, '" class="mb-1">',
						'<a href="', leanEditorURL, '" target="_blank" rel="noopener" style="color:#ff943d;">Run it in the Lean 4 web editor</a>',
						' and edit the code: change ≥ to > and watch the proof break.',
					'</div>',
					'<hr/>',
					'<pre style="', leanStyle.pre, '" class="mb-1">',
						learnLeanEscape(JSON.stringify(record, null, 2)),
					'</pre>',
				'</div>'
			]);

			learnLeanProveView.render('#learn-cryptography-lean-prove-view');
		}
	}
]);

function learnLeanRandomTests(implementation, q, count)
{
	var result = {run: count, passed: 0, failed: 0, firstFailure: undefined};
	var values = new Uint32Array(count * 2);

	crypto.getRandomValues(values);

	for (var i = 0; i < count; i++)
	{
		var a = values[i * 2] % q;
		var b = values[(i * 2) + 1] % q;
		var check = learnLeanCheck(implementation, q, a, b);

		if (check.ok)
		{
			result.passed++;
		}
		else
		{
			result.failed++;
			if (result.firstFailure == undefined) {result.firstFailure = check}
		}
	}

	return result;
}

function learnLeanExhaustive(implementation, q)
{
	var result = {checked: 0, failed: 0, firstFailure: undefined, milliseconds: 0};
	var start = performance.now();

	for (var a = 0; a < q; a++)
	{
		for (var b = 0; b < q; b++)
		{
			var value = implementation.code(q, a, b);

			if (value >= q || value !== (a + b) % q)
			{
				result.failed++;
				if (result.firstFailure == undefined) {result.firstFailure = learnLeanCheck(implementation, q, a, b)}
			}
		}
		result.checked += q;
	}

	result.milliseconds = Math.round(performance.now() - start);

	return result;
}

function learnLeanCheck(implementation, q, a, b)
{
	var value = implementation.code(q, a, b);
	var expected = (a + b) % q;

	return {a: a, b: b, result: value, expected: expected, ok: (value < q && value === expected)};
}

function learnLeanNumber(value)
{
	return Number(value).toLocaleString('en');
}

function learnLeanPercent(fraction)
{
	var percent = fraction * 100;
	return (percent < 0.1 ? percent.toFixed(3) : percent.toFixed(1)) + '%';
}

function learnLeanEscape(text)
{
	return String(text)
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');
}
