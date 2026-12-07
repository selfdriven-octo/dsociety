import { EntityOS } from '/js/entityos.module.class-1.0.0.js';

const eos = new EntityOS();

// dSOCIETY | LEARN-BY-EXAMPLE

// Getting a "foot-hold" on Ed25519: the signatures behind SSH keys, Cardano, KERI and TLS 1.3.

// Step 1 draws an Edwards curve over ordinary numbers, so the shape and the adding rule can be seen.
// Steps 2 to 4 use a small copy of Ed25519: the same equation and constants, in a much smaller field.
// Step 5 uses the real Ed25519 (elliptic.js, loaded by the page layout).

// Ed25519:    -x^2 + y^2 = 1 + d.x^2.y^2 (mod p)   p = 2^255 - 19   d = -121665/121666
// This page:  the same equation, with p = 293. Then d = 259 (mod 293),
//             the curve has 296 points = 8 x 37, and the base point B = (116, 118), where 118 = 4/5 (mod 293).
//             293 is the only prime below 700 where Ed25519's constants give 8 x (a prime) points.

// The hash is SHA-512 (CryptoJS, loaded by the page layout), reduced mod 37.
// Ed25519 hashes a secret seed to get its scalar and a prefix; here the secret a is picked directly.

// Code is free to use.
// It is only provided as to aid learning.

const ed25519Toy =
{
	p: 293,
	d: 259,
	l: 37,
	cofactor: 8,
	base: { x: 116, y: 118 }
};

const ed25519Real =
{
	p: '2<sup>255</sup> − 19',
	l: '2<sup>252</sup> + 27742317777372353535851937790883648493',
	baseY: '46316835694926478169428394003475163141307993866256225615783033603165251855960'
};

const ed25519Style =
{
	panel: 'background-color:rgba(0,0,0,0.7); border-radius: 6px; padding:16px;',
	label: 'color:#e8d5cf;',
	value: 'font-family: PT Mono, monospace; font-size: 1rem; color:#baadab; word-break: normal; overflow-wrap: anywhere;',
	pass: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
	fail: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>'
};

const ed25519Colour =
{
	curve: '#ffa868',
	p: '#f0c870',
	q: '#8ccbea',
	sum: '#f590ae',
	base: '#ffffff',
	publicKey: '#8ccbea',
	nonce: '#b9aef2',
	left: '#f0c870',
	pass: '#6fd3a0',
	fail: '#ff8f8f',
	ink: '#1d1528',
	faint: 'rgba(255,255,255,.14)',
	text: 'rgba(255,255,255,.62)'
};

// What the visitor has set so far. Each step reads it; eos keeps a copy (scope: learn-cryptography-ed25519).

const ed25519State =
{
	signer: 'ed25519',
	bend: 8,			// d = -bend
	angleP: 38,			// degrees clockwise from the top of the curve
	angleQ: 77,
	secret: 17,
	message: 'dSociety',
	message2: 'dSociety, signed again',
	received: 'dSociety',
	reusedR: 22
};

let ed25519ToyPoints;		// every point on the small curve
let ed25519ToyMultiples;	// 0·B, 1·B ... 36·B
let ed25519Dragging;

eos.add(
[
	{
		name: 'learn-cryptography-ed25519-explore',
		code: function ()
		{
			console.log('Step 1 | The curve.');

			ed25519State.signer = eos.get(
			{
				scope: 'learn-cryptography-ed25519',
				context: 'signer',
				valueDefault: 'ed25519'
			});

			learnEd25519StateSave();

			var learnEd25519View = eos.view();

			learnEd25519View.add(
			[
				'<div style="', ed25519Style.panel, '" class="w-md-100 mt-2 mb-4">',
					'<h4 class="fw-bold mb-3 mt-1">Step 1 | The Curve</h4>',
					'<div class="ed-row">',
						'<div class="ed-viz">',
							learnEd25519CurveSVG(),
							'<div class="ed-caption">Drag P and Q along the curve. Slide the bend to 0 for a circle.</div>',
						'</div>',
						'<div class="ed-text" data-ed25519-step="curve">',
							'<div class="" style="', ed25519Style.label, '">Edwards curve</div>',
							'<div style="', ed25519Style.value, '" class="mb-1" data-role="equation"></div>',
							'<div class="" style="', ed25519Style.label, '">Bend</div>',
							'<div class="ed-range">',
								'<input type="range" min="0" max="30" step="0.5" value="', ed25519State.bend, '" data-ed25519-input="bend" aria-label="Bend of the curve">',
								'<output data-role="bend"></output>',
							'</div>',
							'<div class="" style="', ed25519Style.label, '">Two points</div>',
							'<div style="', ed25519Style.value, '" class="mb-1" data-role="points"></div>',
							'<div class="" style="', ed25519Style.label, '">Add them: P + Q</div>',
							'<div style="', ed25519Style.value, '" class="mb-1" data-role="sum"></div>',
							'<div class="" style="', ed25519Style.label, '">The adding rule</div>',
							'<div style="', ed25519Style.value, '" class="mb-1">',
								'x = (x₁y₂ + y₁x₂) / (1 + d·x₁x₂y₁y₂)<br>',
								'y = (y₁y₂ − x₁x₂) / (1 − d·x₁x₂y₁y₂)',
							'</div>',
							'<div class="" style="', ed25519Style.label, '">How the sum is found</div>',
							'<div style="', ed25519Style.value, '" class="mb-1" data-role="how"></div>',
							'<div class="" style="', ed25519Style.label, '">Zero</div>',
							'<div style="', ed25519Style.value, '" class="mb-1">',
								'The top point O = (0, 1). P + O = P.',
							'</div>',
							'<div class="" style="', ed25519Style.label, '">Ed25519\'s curve</div>',
							'<div style="', ed25519Style.value, '" class="mb-1">',
								'−x² + y² = 1 + d·x²·y², with d = −121665/121666. ',
								'The minus sign makes it a twisted Edwards curve; points add by the same kind of rule. ',
								'It is not drawn with ordinary numbers like this picture. See the next step.',
							'</div>',
						'</div>',
					'</div>',
				'</div>',
				'<button type="button" class="btn btn-sm btn-outline-primary text-light entityos-click mb-2"',
					' data-controller="learn-cryptography-ed25519-keys" style="width: 200px;">',
					'Use Whole Numbers',
				'</button>',
				'<div id="learn-cryptography-ed25519-keys-view"></div>'
			]);

			learnEd25519View.render('#learn-cryptography-ed25519-view');

			learnEd25519CurveUpdate();
		}
	},
	{
		name: 'learn-cryptography-ed25519-keys',
		code: function ()
		{
			console.log('Step 2 | Keys on a small curve.');

			learnEd25519ToyInit();
			learnEd25519StateSave();

			console.table(ed25519ToyMultiples);

			var learnEd25519KeysView = eos.view();

			learnEd25519KeysView.add(
			[
				'<div style="', ed25519Style.panel, '" class="w-md-100 mt-2 mb-4">',
					'<h4 class="fw-bold mb-3 mt-1">Step 2 | Keys on a Small Curve (p = ', ed25519Toy.p, ')</h4>',
					'<div class="ed-row">',
						'<div class="ed-viz">',
							'<div data-role="keys-visual"></div>',
							'<div class="ed-caption">Grey: all ', ed25519ToyPoints.length, ' points on the curve. Orange: the ', ed25519Toy.l, ' multiples of B. Line: the hops from B to A.</div>',
						'</div>',
						'<div class="ed-text" data-ed25519-step="keys">',
							'<div class="" style="', ed25519Style.label, '">From a line to a cloud</div>',
							'<div style="', ed25519Style.value, '" class="mb-1">',
								'Ed25519 uses whole numbers that wrap around at a prime, so the curve becomes separate points. ',
								'Ed25519 wraps at p = ', ed25519Real.p, '. This example wraps at p = ', ed25519Toy.p, '.',
							'</div>',
							'<div class="" style="', ed25519Style.label, '">The curve</div>',
							'<div style="', ed25519Style.value, '" class="mb-1">',
								'−x² + y² = 1 + d·x²·y² (mod ', ed25519Toy.p, '), d = −121665/121666 = ', ed25519Toy.d, ' (mod ', ed25519Toy.p, '). ',
								'Ed25519\'s own equation and constant.',
							'</div>',
							'<div class="" style="', ed25519Style.label, '">Points</div>',
							'<div style="', ed25519Style.value, '" class="mb-1">',
								ed25519ToyPoints.length, ' = ', ed25519Toy.cofactor, ' × ', ed25519Toy.l, '. ',
								'Ed25519 has 8 × ℓ, where ℓ is a 253-bit prime.',
							'</div>',
							'<div class="" style="', ed25519Style.label, '">Base point B</div>',
							'<div style="', ed25519Style.value, '" class="mb-1">',
								learnEd25519Point(ed25519Toy.base), '. Its y is 4/5 (mod ', ed25519Toy.p, '), the same rule Ed25519 uses. ',
								'Adding B to itself visits ', ed25519Toy.l, ' points, then returns to zero.',
							'</div>',
							'<div class="" style="', ed25519Style.label, '">Secret key a (pick 1 to ', (ed25519Toy.l - 1), ')</div>',
							'<div class="ed-range">',
								'<input type="range" min="1" max="', (ed25519Toy.l - 1), '" step="1" value="', ed25519State.secret, '" data-ed25519-input="secret" aria-label="Secret key a">',
								'<output data-role="secret"></output>',
							'</div>',
							'<div class="" style="', ed25519Style.label, '">Public key A = a·B</div>',
							'<div style="', ed25519Style.value, '" class="mb-1" data-role="public"></div>',
							'<div class="" style="', ed25519Style.label, '">Forward is quick</div>',
							'<div style="', ed25519Style.value, '" class="mb-1" data-role="forward"></div>',
							'<div class="" style="', ed25519Style.label, '">Backward is the hard part</div>',
							'<div style="', ed25519Style.value, '" class="mb-1">',
								'Finding a from A means trying keys: at most ', (ed25519Toy.l - 1), ' here. ',
								'For Ed25519 the best known method needs about 2<sup>126</sup> steps.',
							'</div>',
						'</div>',
					'</div>',
				'</div>',
				'<button type="button" class="btn btn-sm btn-outline-primary text-light entityos-click mb-2"',
					' data-controller="learn-cryptography-ed25519-sign" style="width: 200px;">',
					(ed25519State.signer == 'reuse' ? 'Sign Two Messages' : 'Sign a Message'),
				'</button>',
				'<div id="learn-cryptography-ed25519-sign-view"></div>'
			]);

			learnEd25519KeysView.render('#learn-cryptography-ed25519-keys-view');

			learnEd25519KeysUpdate();
		}
	},
	{
		name: 'learn-cryptography-ed25519-sign',
		code: function ()
		{
			learnEd25519ToyInit();

			var learnEd25519SignView = eos.view();

			if (ed25519State.signer == 'reuse')
			{
				console.log('Step 3 | Sign two messages with one r.');

				// A random r, picked once and then (wrongly) used for both messages

				ed25519State.reusedR = 1 + (crypto.getRandomValues(new Uint8Array(1))[0] % (ed25519Toy.l - 1));

				learnEd25519SignView.add(
				[
					'<div style="', ed25519Style.panel, '" class="w-md-100 mt-2 mb-4">',
						'<h4 class="fw-bold mb-3 mt-1">Step 3 | Sign Two Messages With One r</h4>',
						'<div class="ed-row">',
							'<div class="ed-viz">',
								'<div data-role="sign-visual"></div>',
								'<div class="ed-caption">B: the base point. A: the public key. R: the same point in both signatures.</div>',
							'</div>',
							'<div class="ed-text" data-ed25519-step="sign">',
								'<div class="" style="', ed25519Style.label, '">The mistake</div>',
								'<div style="', ed25519Style.value, '" class="mb-1">',
									'This signer picks r at random, then uses it again. Ed25519 never does: its r depends on the message.',
								'</div>',
								'<div class="" style="', ed25519Style.label, '">The reused number r</div>',
								'<div style="', ed25519Style.value, '" class="mb-1" data-role="r"></div>',
								'<div class="" style="', ed25519Style.label, '">Message 1</div>',
								'<input type="text" class="form-control mb-1" maxlength="80" data-ed25519-input="message" aria-label="Message 1" value="', learnEd25519Escape(ed25519State.message), '">',
								'<div style="', ed25519Style.value, '" class="mb-1" data-role="signature1"></div>',
								'<div class="" style="', ed25519Style.label, '">Message 2</div>',
								'<input type="text" class="form-control mb-1" maxlength="80" data-ed25519-input="message2" aria-label="Message 2" value="', learnEd25519Escape(ed25519State.message2), '">',
								'<div style="', ed25519Style.value, '" class="mb-1" data-role="signature2"></div>',
								'<div class="" style="', ed25519Style.label, '">Do both verify?</div>',
								'<div data-role="both"></div>',
								'<div class="" style="', ed25519Style.label, '">The giveaway</div>',
								'<div style="', ed25519Style.value, '" class="mb-1">',
									'The same R appears in both signatures. Anyone can see that.',
								'</div>',
							'</div>',
						'</div>',
					'</div>',
					'<button type="button" class="btn btn-sm btn-outline-primary text-light entityos-click mb-2"',
						' data-controller="learn-cryptography-ed25519-verify" style="width: 200px;">',
						'Recover the Secret Key',
					'</button>',
					'<div id="learn-cryptography-ed25519-verify-view"></div>'
				]);
			}
			else
			{
				console.log('Step 3 | Sign.');

				learnEd25519SignView.add(
				[
					'<div style="', ed25519Style.panel, '" class="w-md-100 mt-2 mb-4">',
						'<h4 class="fw-bold mb-3 mt-1">Step 3 | Sign</h4>',
						'<div class="ed-row">',
							'<div class="ed-viz">',
								'<div data-role="sign-visual"></div>',
								'<div class="ed-caption">B: the base point. A: the public key. R: the one-time point for this message.</div>',
							'</div>',
							'<div class="ed-text" data-ed25519-step="sign">',
								'<div class="" style="', ed25519Style.label, '">Message</div>',
								'<input type="text" class="form-control mb-1" maxlength="80" data-ed25519-input="message" aria-label="Message" value="', learnEd25519Escape(ed25519State.message), '">',
								'<div class="" style="', ed25519Style.label, '">1. A one-time number r</div>',
								'<div style="', ed25519Style.value, '" class="mb-1" data-role="r"></div>',
								'<div class="" style="', ed25519Style.label, '">2. Its point R = r·B</div>',
								'<div style="', ed25519Style.value, '" class="mb-1" data-role="R"></div>',
								'<div class="" style="', ed25519Style.label, '">3. The challenge h</div>',
								'<div style="', ed25519Style.value, '" class="mb-1" data-role="h"></div>',
								'<div class="" style="', ed25519Style.label, '">4. The response S = (r + h·a) mod ', ed25519Toy.l, '</div>',
								'<div style="', ed25519Style.value, '" class="mb-1" data-role="S"></div>',
								'<div class="" style="', ed25519Style.label, '">Signature</div>',
								'<div style="', ed25519Style.value, '" class="mb-1" data-role="signature"></div>',
							'</div>',
						'</div>',
					'</div>',
					'<button type="button" class="btn btn-sm btn-outline-primary text-light entityos-click mb-2"',
						' data-controller="learn-cryptography-ed25519-verify" style="width: 200px;">',
						'Verify the Signature',
					'</button>',
					'<div id="learn-cryptography-ed25519-verify-view"></div>'
				]);
			}

			learnEd25519SignView.render('#learn-cryptography-ed25519-sign-view');

			learnEd25519SignUpdate();
		}
	},
	{
		name: 'learn-cryptography-ed25519-verify',
		code: function ()
		{
			learnEd25519ToyInit();

			var learnEd25519VerifyView = eos.view();

			if (ed25519State.signer == 'reuse')
			{
				console.log('Step 4 | Recover the secret key.');

				learnEd25519VerifyView.add(
				[
					'<div style="', ed25519Style.panel, '" class="w-md-100 mt-2 mb-4">',
						'<h4 class="fw-bold mb-3 mt-1">Step 4 | Recover the Secret Key</h4>',
						'<div class="ed-row">',
							'<div class="ed-viz">',
								'<div data-role="verify-visual"></div>',
								'<div class="ed-caption">The recovered number, multiplied by B, lands on the public key A.</div>',
							'</div>',
							'<div class="ed-text" data-ed25519-step="verify">',
								'<div class="" style="', ed25519Style.label, '">Known to everyone</div>',
								'<div style="', ed25519Style.value, '" class="mb-1">',
									'The public key A, both messages and both signatures. Not the secret a.',
								'</div>',
								'<div class="" style="', ed25519Style.label, '">Subtract the two responses</div>',
								'<div style="', ed25519Style.value, '" class="mb-1">',
									'S₁ − S₂ = (r + h₁·a) − (r + h₂·a) = (h₁ − h₂)·a. The reused r cancels out.',
								'</div>',
								'<div class="" style="', ed25519Style.label, '">Solve for a</div>',
								'<div style="', ed25519Style.value, '" class="mb-1" data-role="solve"></div>',
								'<div class="" style="', ed25519Style.label, '">Result</div>',
								'<div data-role="result"></div>',
								'<div class="" style="', ed25519Style.label, '">It has happened</div>',
								'<div style="', ed25519Style.value, '" class="mb-1">',
									'In 2010 the key that signed PlayStation 3 software was recovered this way: its ECDSA signatures reused one number.',
								'</div>',
								'<div class="" style="', ed25519Style.label, '">Ed25519\'s answer</div>',
								'<div style="', ed25519Style.value, '" class="mb-1">',
									'r = SHA-512(secret prefix ‖ message). A different message gives a different r, and there is no random number generator to fail.',
								'</div>',
							'</div>',
						'</div>',
					'</div>'
				]);
			}
			else
			{
				console.log('Step 4 | Verify.');

				ed25519State.received = ed25519State.message;

				learnEd25519VerifyView.add(
				[
					'<div style="', ed25519Style.panel, '" class="w-md-100 mt-2 mb-4">',
						'<h4 class="fw-bold mb-3 mt-1">Step 4 | Verify</h4>',
						'<div class="ed-row">',
							'<div class="ed-viz">',
								'<div data-role="verify-visual"></div>',
								'<div class="ed-caption">Filled: S·B. Ring: R + h·A. The signature is valid when they are the same point.</div>',
							'</div>',
							'<div class="ed-text" data-ed25519-step="verify">',
								'<div class="" style="', ed25519Style.label, '">The verifier has</div>',
								'<div style="', ed25519Style.value, '" class="mb-1">',
									'The public key A, the message and the signature (R, S). Not the secret a.',
								'</div>',
								'<div class="" style="', ed25519Style.label, '">Message received (change it to tamper)</div>',
								'<input type="text" class="form-control mb-1" maxlength="80" data-ed25519-input="received" aria-label="Message received" value="', learnEd25519Escape(ed25519State.received), '">',
								'<div class="" style="', ed25519Style.label, '">The challenge h, worked out again</div>',
								'<div style="', ed25519Style.value, '" class="mb-1" data-role="h"></div>',
								'<div class="" style="', ed25519Style.label, '">Left side: S·B</div>',
								'<div style="', ed25519Style.value, '" class="mb-1" data-role="left"></div>',
								'<div class="" style="', ed25519Style.label, '">Right side: R + h·A</div>',
								'<div style="', ed25519Style.value, '" class="mb-1" data-role="right"></div>',
								'<div class="" style="', ed25519Style.label, '">Result</div>',
								'<div data-role="result"></div>',
								'<div class="" style="', ed25519Style.label, '">Why it works</div>',
								'<div style="', ed25519Style.value, '" class="mb-1">',
									'S·B = (r + h·a)·B = r·B + h·(a·B) = R + h·A.',
								'</div>',
							'</div>',
						'</div>',
					'</div>'
				]);
			}

			learnEd25519VerifyView.add(
			[
				'<button type="button" class="btn btn-sm btn-outline-primary text-light entityos-click mb-2"',
					' data-controller="learn-cryptography-ed25519-real" style="width: 200px;">',
					'Use the Real Ed25519',
				'</button>',
				'<div id="learn-cryptography-ed25519-real-view"></div>'
			]);

			learnEd25519VerifyView.render('#learn-cryptography-ed25519-verify-view');

			learnEd25519VerifyUpdate();
		}
	},
	{
		name: 'learn-cryptography-ed25519-real',
		code: function ()
		{
			console.log('Step 5 | The real Ed25519.');

			var learnEd25519RealView = eos.view();

			if (window.elliptic == undefined || window.elliptic.eddsa == undefined)
			{
				learnEd25519RealView.add(
				[
					'<div style="', ed25519Style.panel, '" class="w-md-100 mt-2 mb-4">',
						'<h4 class="fw-bold mb-3 mt-1">Step 5 | The Real Ed25519</h4>',
						'<div class="mb-1 fw-bold text-danger" style="display:flex; align-items:center; gap:8px;">',
							ed25519Style.fail, 'The Ed25519 library (elliptic.js) did not load. Check the connection and try again.',
						'</div>',
					'</div>'
				]);

				learnEd25519RealView.render('#learn-cryptography-ed25519-real-view');
				return;
			}

			// Real keys, a real signature: 32 random bytes in, 32-byte public key and 64-byte signature out.

			const ec = new window.elliptic.eddsa('ed25519');

			const seed = Array.from(crypto.getRandomValues(new Uint8Array(32)));
			const key = ec.keyFromSecret(seed);
			const publicKey = key.getPublic();

			const message = ed25519State.message;
			const messageBytes = learnEd25519Bytes(message);

			const signature = key.sign(messageBytes).toBytes();
			const signatureAgain = key.sign(messageBytes).toBytes();
			const valid = key.verify(messageBytes, signature);

			const changed = (message.length == 0 ? 'x' : message.slice(0, -1) + (message.slice(-1) == 'x' ? 'y' : 'x'));
			const validChanged = key.verify(learnEd25519Bytes(changed), signature);

			const real =
			{
				publicKey: learnEd25519Hex(publicKey),
				message: message,
				R: learnEd25519Hex(signature.slice(0, 32)),
				S: learnEd25519Hex(signature.slice(32)),
				valid: valid,
				validChanged: validChanged,
				deterministic: (learnEd25519Hex(signature) == learnEd25519Hex(signatureAgain))
			};

			eos.set(
			{
				scope: 'learn-cryptography-ed25519',
				context: 'real',
				value: real
			});

			console.table(real);

			learnEd25519RealView.add(
			[
				'<div style="', ed25519Style.panel, '" class="w-md-100 mt-2 mb-4">',
					'<h4 class="fw-bold mb-3 mt-1">Step 5 | The Real Ed25519</h4>',
					'<div class="" style="', ed25519Style.label, '">Secret seed (32 random bytes)</div>',
					'<div style="', ed25519Style.value, '" class="mb-1">', learnEd25519Hex(seed), '</div>',
					'<div class="" style="', ed25519Style.label, '">Public key A (32 bytes: its y, and one bit for the sign of x)</div>',
					learnEd25519BytesSVG(publicKey, ed25519Colour.publicKey, 'Public key, 32 bytes'),
					'<div style="', ed25519Style.value, '" class="mb-1">', real.publicKey, '</div>',
					'<div class="" style="', ed25519Style.label, '">Message</div>',
					'<div style="', ed25519Style.value, '" class="mb-1">', learnEd25519Escape(message), '</div>',
					'<div class="" style="', ed25519Style.label, '">Signature, first half: the point R (32 bytes)</div>',
					learnEd25519BytesSVG(signature.slice(0, 32), ed25519Colour.nonce, 'R, 32 bytes'),
					'<div style="', ed25519Style.value, '" class="mb-1">', real.R, '</div>',
					'<div class="" style="', ed25519Style.label, '">Signature, second half: the number S (32 bytes)</div>',
					learnEd25519BytesSVG(signature.slice(32), ed25519Colour.left, 'S, 32 bytes'),
					'<div style="', ed25519Style.value, '" class="mb-1">', real.S, '</div>',
					'<div class="" style="', ed25519Style.label, '">Verify</div>',
					'<div class="mb-1 fw-bold ', (valid ? 'text-success' : 'text-danger'), '" style="display:flex; align-items:center; gap:8px;">',
						(valid ? ed25519Style.pass : ed25519Style.fail),
						(valid ? 'Valid' : 'Invalid'),
					'</div>',
					'<div class="" style="', ed25519Style.label, '">Verify with one character changed (', learnEd25519Escape(changed), ')</div>',
					'<div class="mb-1 fw-bold ', (validChanged ? 'text-success' : 'text-danger'), '" style="display:flex; align-items:center; gap:8px;">',
						(validChanged ? ed25519Style.pass : ed25519Style.fail),
						(validChanged ? 'Valid' : 'Invalid: rejected'),
					'</div>',
					'<div class="" style="', ed25519Style.label, '">Sign the same message again</div>',
					'<div style="', ed25519Style.value, '" class="mb-1">',
						(real.deterministic
							? 'The same 64 bytes. Ed25519 signatures use no random numbers.'
							: 'A different signature.'),
					'</div>',
					'<div class="" style="', ed25519Style.label, '">The same steps, bigger numbers</div>',
					'<div class="ed-compare mb-1" style="', ed25519Style.value, '">',
						'<div class="ed-compare-head"></div><div class="ed-compare-head">This page</div><div class="ed-compare-head">Ed25519</div>',
						'<div>Field p</div><div>', ed25519Toy.p, '</div><div>', ed25519Real.p, '</div>',
						'<div>Points</div><div>', (ed25519Toy.cofactor * ed25519Toy.l), ' = ', ed25519Toy.cofactor, ' × ', ed25519Toy.l, '</div><div>8 × ℓ</div>',
						'<div>ℓ</div><div>', ed25519Toy.l, '</div><div>', ed25519Real.l, '</div>',
						'<div>B\'s y = 4/5</div><div>', ed25519Toy.base.y, '</div><div>', ed25519Real.baseY, '</div>',
						'<div>Hash</div><div>SHA-512 mod ', ed25519Toy.l, '</div><div>SHA-512 mod ℓ</div>',
						'<div>Find a from A</div><div>up to ', (ed25519Toy.l - 1), ' tries</div><div>about 2<sup>126</sup> steps</div>',
					'</div>',
				'</div>'
			]);

			learnEd25519RealView.render('#learn-cryptography-ed25519-real-view');
		}
	}
]);

// STATE

function learnEd25519StateSave()
{
	eos.set(
	{
		scope: 'learn-cryptography-ed25519',
		context: 'state',
		value: Object.assign({}, ed25519State)
	});
}

// STEP 1 | AN EDWARDS CURVE OVER ORDINARY NUMBERS:  x^2 + y^2 = 1 + d.x^2.y^2

// The point at a given angle (clockwise from the top). At d = 0 the curve is the unit circle.

function learnEd25519CurvePoint(angle, d)
{
	const theta = angle * Math.PI / 180;
	const s = Math.sin(theta);
	const c = Math.cos(theta);
	const r = Math.sqrt(2 / (1 + Math.sqrt(1 - (4 * d * s * s * c * c))));

	return { x: r * s, y: r * c };
}

function learnEd25519CurveAdd(P, Q, d)
{
	const t = d * P.x * Q.x * P.y * Q.y;

	return {
		x: ((P.x * Q.y) + (P.y * Q.x)) / (1 + t),
		y: ((P.y * Q.y) - (P.x * Q.x)) / (1 - t)
	};
}

// The hyperbola through P, Q and the bottom point (0, -1) meets the curve at one more point: -(P + Q).
// It has the form  cZ.(1 + y) + cXY.x.y + cXZ.x = 0,  so  y = -(cZ + cXZ.x) / (cZ + cXY.x)

function learnEd25519CurveHyperbola(P, Q)
{
	const rowP = [1 + P.y, P.x * P.y, P.x];
	const rowQ = [1 + Q.y, Q.x * Q.y, Q.x];

	const cZ = (rowP[1] * rowQ[2]) - (rowP[2] * rowQ[1]);
	const cXY = (rowP[2] * rowQ[0]) - (rowP[0] * rowQ[2]);
	const cXZ = (rowP[0] * rowQ[1]) - (rowP[1] * rowQ[0]);

	if (Math.hypot(cZ, cXY, cXZ) < 1e-7) {return ''}

	let path = [];
	let drawing = false;
	let signBefore = 0;

	for (let x = -1.56; x <= 1.56; x += 0.008)
	{
		const denominator = cZ + (cXY * x);
		const sign = Math.sign(denominator);
		const y = (Math.abs(denominator) < 1e-9 ? NaN : -(cZ + (cXZ * x)) / denominator);

		if (sign != signBefore) {drawing = false}
		signBefore = sign;

		if (isFinite(y) && Math.abs(y) <= 1.56)
		{
			path.push((drawing ? 'L' : 'M') + (x * 100).toFixed(1) + ' ' + (-y * 100).toFixed(1));
			drawing = true;
		}
		else
		{
			drawing = false;
		}
	}

	return path.join('');
}

function learnEd25519CurveArc(angle, radius)
{
	const turn = ((angle % 360) + 360) % 360;

	if (turn < 0.5) {return ''}

	const theta = turn * Math.PI / 180;

	return 'M0 ' + (-radius) +
			'A' + radius + ' ' + radius + ' 0 ' + (turn > 180 ? 1 : 0) + ' 1 ' +
			(radius * Math.sin(theta)).toFixed(1) + ' ' + (-radius * Math.cos(theta)).toFixed(1);
}

function learnEd25519Hexagon(radius)
{
	let points = [];

	for (let corner = 0; corner < 6; corner++)
	{
		const theta = ((corner * 60) - 90) * Math.PI / 180;
		points.push((radius * Math.cos(theta)).toFixed(1) + ',' + (radius * Math.sin(theta)).toFixed(1));
	}

	return points.join(' ');
}

function learnEd25519CurveSVG()
{
	const halo = 'paint-order="stroke" stroke="' + ed25519Colour.ink + '" stroke-width="3.5" stroke-linejoin="round"';
	const text = 'font-family="JetBrains Mono, monospace" font-size="13" font-weight="500" text-anchor="middle" ' + halo;

	const handle = function (name, colour)
	{
		return [
			'<g class="ed-handle" data-role="', name, '" data-ed25519-handle="', name, '" tabindex="0" role="slider"',
				' aria-label="Point ', name, ', degrees clockwise from the top" aria-valuemin="0" aria-valuemax="360">',
				'<circle r="20" fill="transparent"/>',
				'<circle class="ed-ring" r="8.5" fill="', colour, '" stroke="', ed25519Colour.ink, '" stroke-width="2"/>',
				'<text ', text, ' fill="', colour, '">', name, '</text>',
			'</g>'
		].join('');
	};

	return [
		'<svg viewBox="-160 -160 320 320" role="group" aria-label="An Edwards curve with two points, P and Q, and their sum" data-ed25519="curve">',
			'<line x1="-150" y1="0" x2="150" y2="0" stroke="', ed25519Colour.faint, '" stroke-dasharray="3 5"/>',
			'<line x1="0" y1="-150" x2="0" y2="150" stroke="', ed25519Colour.faint, '" stroke-dasharray="3 5"/>',
			'<circle data-role="ghost" r="100" fill="none" stroke="rgba(255,255,255,.24)" stroke-dasharray="2 6"/>',
			'<path data-role="hyperbola" fill="none" stroke="rgba(255,255,255,.5)" stroke-width="1.2" stroke-dasharray="6 4"/>',
			'<path data-role="curve" fill="rgba(255,168,104,.07)" stroke="', ed25519Colour.curve, '" stroke-width="2.5" stroke-linejoin="round"/>',
			'<path data-role="arc-sum" fill="none" stroke="', ed25519Colour.sum, '" stroke-width="3" stroke-linecap="round"/>',
			'<path data-role="arc-q" fill="none" stroke="', ed25519Colour.q, '" stroke-width="3" stroke-linecap="round"/>',
			'<path data-role="arc-p" fill="none" stroke="', ed25519Colour.p, '" stroke-width="3" stroke-linecap="round"/>',
			'<line data-role="mirror" stroke="', ed25519Colour.sum, '" stroke-width="1.2" stroke-dasharray="3 4"/>',
			'<g data-role="bottom" transform="translate(0 100)">',
				'<circle r="3.5" fill="', ed25519Colour.ink, '" stroke="rgba(255,255,255,.7)" stroke-width="1.3"/>',
				'<text font-family="JetBrains Mono, monospace" font-size="10" text-anchor="middle" y="17" fill="', ed25519Colour.text, '" ', halo, '>(0, −1)</text>',
			'</g>',
			'<g transform="translate(0 -100)">',
				'<circle r="4.5" fill="', ed25519Colour.ink, '" stroke="#ffffff" stroke-width="1.6"/>',
				'<text ', text, ' fill="#ffffff" y="-12">O</text>',
			'</g>',
			'<circle data-role="minus" r="4.5" fill="', ed25519Colour.ink, '" stroke="', ed25519Colour.sum, '" stroke-width="1.6"/>',
			'<g data-role="sum">',
				'<polygon points="', learnEd25519Hexagon(10), '" fill="', ed25519Colour.sum, '" stroke="', ed25519Colour.ink, '" stroke-width="2"/>',
				'<text ', text, ' fill="', ed25519Colour.sum, '">P + Q</text>',
			'</g>',
			handle('Q', ed25519Colour.q),
			handle('P', ed25519Colour.p),
		'</svg>'
	].join('');
}

function learnEd25519CurveUpdate()
{
	const svg = document.querySelector('[data-ed25519="curve"]');
	const step = document.querySelector('[data-ed25519-step="curve"]');

	if (svg == null || step == null) {return}

	const d = -ed25519State.bend;
	const circle = (ed25519State.bend < 0.05);

	const P = learnEd25519CurvePoint(ed25519State.angleP, d);
	const Q = learnEd25519CurvePoint(ed25519State.angleQ, d);
	const sum = learnEd25519CurveAdd(P, Q, d);

	const role = function (name) {return svg.querySelector('[data-role="' + name + '"]')};

	// The curve

	let path = [];

	for (let angle = 0; angle <= 360; angle += 1.5)
	{
		const point = learnEd25519CurvePoint(angle, d);
		path.push((angle == 0 ? 'M' : 'L') + (point.x * 100).toFixed(1) + ' ' + (-point.y * 100).toFixed(1));
	}

	role('curve').setAttribute('d', path.join('') + 'Z');
	role('ghost').style.display = (circle ? 'none' : '');

	// How the sum is found: angles on the circle, a hyperbola once the curve is bent

	role('arc-p').setAttribute('d', (circle ? learnEd25519CurveArc(ed25519State.angleP, 34) : ''));
	role('arc-q').setAttribute('d', (circle ? learnEd25519CurveArc(ed25519State.angleQ, 46) : ''));
	role('arc-sum').setAttribute('d', (circle ? learnEd25519CurveArc(ed25519State.angleP + ed25519State.angleQ, 58) : ''));

	const apart = (Math.abs(ed25519State.angleP - ed25519State.angleQ) < 0.2
		? learnEd25519CurvePoint(ed25519State.angleQ + 0.2, d)
		: Q);

	role('hyperbola').setAttribute('d', (circle ? '' : learnEd25519CurveHyperbola(P, apart)));

	role('mirror').setAttribute('x1', (-sum.x * 100).toFixed(1));
	role('mirror').setAttribute('x2', (sum.x * 100).toFixed(1));
	role('mirror').setAttribute('y1', (-sum.y * 100).toFixed(1));
	role('mirror').setAttribute('y2', (-sum.y * 100).toFixed(1));
	role('mirror').style.display = (circle ? 'none' : '');

	role('minus').setAttribute('cx', (-sum.x * 100).toFixed(1));
	role('minus').setAttribute('cy', (-sum.y * 100).toFixed(1));
	role('minus').style.display = (circle ? 'none' : '');
	role('bottom').style.display = (circle ? 'none' : '');

	// The points, each with its label pushed outwards

	const place = function (name, point, distance)
	{
		const group = role(name);
		const length = Math.hypot(point.x, point.y) || 1;
		const label = group.querySelector('text');

		group.setAttribute('transform', 'translate(' + (point.x * 100).toFixed(1) + ' ' + (-point.y * 100).toFixed(1) + ')');
		label.setAttribute('x', ((point.x / length) * distance).toFixed(1));
		label.setAttribute('y', ((-point.y / length) * distance + 4.5).toFixed(1));
	};

	place('P', P, 22);
	place('Q', Q, 22);
	place('sum', sum, 30);

	role('P').setAttribute('aria-valuenow', Math.round(ed25519State.angleP));
	role('Q').setAttribute('aria-valuenow', Math.round(ed25519State.angleQ));

	// The words

	const show = function (name, html) {step.querySelector('[data-role="' + name + '"]').innerHTML = html};

	show('bend', 'd = ' + learnEd25519Signed(d, 1));

	show('equation', (circle
		? 'x² + y² = 1. With d = 0 it is a circle.'
		: 'x² + y² = 1 + d·x²·y², with d = ' + learnEd25519Signed(d, 1) + '.'));

	show('points', 'P = ' + learnEd25519Pair(P) + '<br>Q = ' + learnEd25519Pair(Q));
	show('sum', 'P + Q = ' + learnEd25519Pair(sum));

	if (circle)
	{
		const angleSum = ed25519State.angleP + ed25519State.angleQ;

		show('how',
			'On a circle, adding points adds their angles from the top: ' +
			Math.round(ed25519State.angleP) + '° + ' + Math.round(ed25519State.angleQ) + '° = ' + Math.round(angleSum) + '°' +
			(angleSum >= 360 ? ', which is ' + Math.round(angleSum - 360) + '° after a full turn' : '') + '. ' +
			'The adding rule above gives exactly that. Now bend the curve.');
	}
	else
	{
		show('how',
			'Angles no longer add, but the rule still lands on the curve. ' +
			'The dashed line is the hyperbola through P, Q and the bottom point (0, −1). ' +
			'It meets the curve at one more point; mirror that point left to right to get P + Q.');
	}
}

// STEPS 2 TO 4 | THE SAME CURVE AS ED25519, IN A SMALL FIELD:  -x^2 + y^2 = 1 + d.x^2.y^2 (mod 293)

function learnEd25519Mod(value, modulus)
{
	return ((value % modulus) + modulus) % modulus;
}

function learnEd25519Inverse(value, modulus)
{
	// value^(modulus - 2) mod modulus, by square-and-multiply (Fermat's little theorem)

	let result = 1;
	let base = learnEd25519Mod(value, modulus);
	let exponent = modulus - 2;

	while (exponent > 0)
	{
		if (exponent & 1) {result = (result * base) % modulus}
		base = (base * base) % modulus;
		exponent = exponent >> 1;
	}

	return result;
}

function learnEd25519ToyAdd(P, Q)
{
	const p = ed25519Toy.p;
	const t = (((ed25519Toy.d * P.x) % p) * ((Q.x * P.y) % p) % p) * Q.y % p;

	// x = (x1.y2 + y1.x2) / (1 + d.x1.x2.y1.y2)     y = (y1.y2 + x1.x2) / (1 - d.x1.x2.y1.y2)
	// d is not a square mod p, so neither denominator is ever zero: one rule for every pair of points.

	return {
		x: learnEd25519Mod(((P.x * Q.y) + (P.y * Q.x)) * learnEd25519Inverse(1 + t, p), p),
		y: learnEd25519Mod(((P.y * Q.y) + (P.x * Q.x)) * learnEd25519Inverse(1 - t, p), p)
	};
}

function learnEd25519ToyMultiply(k, P)
{
	// Double-and-add: read k in binary

	let result = { x: 0, y: 1 };
	let addend = P;

	k = learnEd25519Mod(k, ed25519Toy.l);

	while (k > 0)
	{
		if (k & 1) {result = learnEd25519ToyAdd(result, addend)}
		addend = learnEd25519ToyAdd(addend, addend);
		k = k >> 1;
	}

	return result;
}

function learnEd25519ToyInit()
{
	if (ed25519ToyPoints != undefined) {return}

	const p = ed25519Toy.p;

	ed25519ToyPoints = [];

	for (let x = 0; x < p; x++)
	{
		for (let y = 0; y < p; y++)
		{
			const xx = (x * x) % p;
			const yy = (y * y) % p;

			if (learnEd25519Mod(yy - xx - 1 - (((ed25519Toy.d * xx) % p) * yy), p) == 0)
			{
				ed25519ToyPoints.push({ x: x, y: y });
			}
		}
	}

	ed25519ToyMultiples = [{ x: 0, y: 1 }];

	for (let k = 1; k < ed25519Toy.l; k++)
	{
		ed25519ToyMultiples.push(learnEd25519ToyAdd(ed25519ToyMultiples[k - 1], ed25519Toy.base));
	}
}

// SHA-512 of some text, as a number mod l

function learnEd25519Hash(text)
{
	if (window.CryptoJS != undefined && window.CryptoJS.SHA512 != undefined)
	{
		return Number(BigInt('0x' + window.CryptoJS.SHA512(text).toString()) % BigInt(ed25519Toy.l));
	}

	// No SHA-512 to hand: a small stand-in hash (FNV-1a), good enough to show the steps

	let hash = 2166136261;

	for (let index = 0; index < text.length; index++)
	{
		hash = Math.imul(hash ^ text.charCodeAt(index), 16777619) >>> 0;
	}

	return hash % ed25519Toy.l;
}

function learnEd25519ToySign(secret, message, r)
{
	const A = ed25519ToyMultiples[secret];

	if (r == undefined)
	{
		// Ed25519: r comes from the secret and the message, never from a random number generator
		r = learnEd25519Hash('r|' + secret + '|' + message);
		if (r == 0) {r = 1}
	}

	const R = ed25519ToyMultiples[r];
	const h = learnEd25519Hash(R.x + ',' + R.y + '|' + A.x + ',' + A.y + '|' + message);
	const S = (r + (h * secret)) % ed25519Toy.l;

	return { r: r, R: R, h: h, S: S };
}

function learnEd25519ToyVerify(A, message, signature)
{
	const h = learnEd25519Hash(signature.R.x + ',' + signature.R.y + '|' + A.x + ',' + A.y + '|' + message);
	const left = ed25519ToyMultiples[signature.S];
	const right = learnEd25519ToyAdd(signature.R, learnEd25519ToyMultiply(h, A));

	return { h: h, left: left, right: right, valid: (left.x == right.x && left.y == right.y) };
}

// The cloud of points, with some of them marked

function learnEd25519CloudSVG(param)
{
	const p = ed25519Toy.p;
	const halo = 'paint-order="stroke" stroke="' + ed25519Colour.ink + '" stroke-width="3" stroke-linejoin="round"';
	const small = 'font-family="JetBrains Mono, monospace" font-size="9" fill="' + ed25519Colour.text + '"';

	const X = function (point) {return point.x};
	const Y = function (point) {return (p - 1) - point.y};

	let svg =
	[
		'<svg viewBox="-28 -12 334 334" role="img" aria-label="', param.label, '">',
			'<rect x="-4" y="-4" width="', (p + 7), '" height="', (p + 7), '" rx="6" fill="none" stroke="', ed25519Colour.faint, '"/>',
			'<text ', small, ' x="0" y="', (p + 16), '" text-anchor="middle">0</text>',
			'<text ', small, ' x="', (p - 1), '" y="', (p + 16), '" text-anchor="middle">', (p - 1), '</text>',
			'<text ', small, ' x="', ((p - 1) / 2), '" y="', (p + 16), '" text-anchor="middle">x</text>',
			'<text ', small, ' x="-8" y="3" text-anchor="end">', (p - 1), '</text>',
			'<text ', small, ' x="-8" y="', ((p - 1) / 2 + 3), '" text-anchor="end">y</text>'
	];

	_.each(ed25519ToyPoints, function (point)
	{
		svg.push('<circle cx="', X(point), '" cy="', Y(point), '" r="1.6" fill="rgba(255,255,255,.36)"/>');
	});

	const hops = (param.hops == undefined ? 0 : param.hops);

	if (hops > 1)
	{
		let line = [];

		for (let k = 1; k <= hops; k++)
		{
			line.push(X(ed25519ToyMultiples[k]) + ',' + Y(ed25519ToyMultiples[k]));
		}

		svg.push('<polyline points="', line.join(' '), '" fill="none" stroke="', ed25519Colour.curve, '" stroke-width="0.9" stroke-opacity=".5" stroke-linejoin="round"/>');
	}

	_.each(ed25519ToyMultiples, function (point, k)
	{
		svg.push('<circle cx="', X(point), '" cy="', Y(point), '" r="', (k <= hops ? 3 : 2.6), '" fill="', ed25519Colour.curve, '"',
			' fill-opacity="', (k >= 1 && k <= hops ? 1 : 0.7), '"/>');
	});

	// Markers that share a point share a label

	let markers = [];

	_.each(param.markers, function (marker)
	{
		const same = _.find(markers, function (other)
		{
			return (other.point.x == marker.point.x && other.point.y == marker.point.y && other.ring == marker.ring);
		});

		if (same == undefined)
		{
			markers.push(Object.assign({}, marker));
		}
		else
		{
			same.label = _.compact([same.label, marker.label]).join(' = ');
		}
	});

	_.each(markers, function (marker)
	{
		const x = X(marker.point);
		const y = Y(marker.point);
		const left = (x > p * 0.68);
		const below = (y < 26);

		svg.push('<g transform="translate(', x, ' ', y, ')">');

		if (marker.ring)
		{
			svg.push('<circle r="10.5" fill="none" stroke="', marker.colour, '" stroke-width="2.2"/>');
		}
		else
		{
			svg.push('<polygon points="', learnEd25519Hexagon(7), '" fill="', marker.colour, '" stroke="', ed25519Colour.ink, '" stroke-width="1.6"/>');
		}

		if (marker.label != undefined)
		{
			svg.push(
				'<text font-family="JetBrains Mono, monospace" font-size="11" font-weight="500" fill="', marker.colour, '" ', halo,
					' x="', (left ? -13 : 13), '" y="', (marker.ring ? (below ? 26 : -15) : (below ? 12 : -6)), '"',
					' text-anchor="', (left ? 'end' : 'start'), '">', marker.label, '</text>');
		}

		svg.push('</g>');
	});

	svg.push('</svg>');

	return svg.join('');
}

function learnEd25519KeysUpdate()
{
	const step = document.querySelector('[data-ed25519-step="keys"]');
	const visual = document.querySelector('[data-role="keys-visual"]');

	if (step == null || visual == null) {return}

	const a = ed25519State.secret;
	const A = ed25519ToyMultiples[a];

	visual.innerHTML = learnEd25519CloudSVG(
	{
		label: 'The ' + ed25519ToyPoints.length + ' points of the curve mod ' + ed25519Toy.p + ', with the base point B and the public key A marked',
		hops: a,
		markers:
		[
			{ point: ed25519ToyMultiples[0], label: 'O', colour: '#ffffff' },
			{ point: ed25519Toy.base, label: 'B', colour: ed25519Colour.base },
			{ point: A, label: 'A = ' + a + '·B', colour: ed25519Colour.publicKey }
		]
	});

	const show = function (name, html) {step.querySelector('[data-role="' + name + '"]').innerHTML = html};

	show('secret', 'a = ' + a);
	show('public', 'A = ' + a + '·B = ' + learnEd25519Point(A));

	// Double-and-add: one doubling per binary digit after the first, one addition per extra 1

	const binary = a.toString(2);
	const doublings = binary.length - 1;
	const additions = binary.replace(/0/g, '').length - 1;

	show('forward', (a == 1
		? '1·B is B itself. Ed25519 needs about 255 doublings.'
		: a + ' is ' + binary + ' in binary: ' +
			doublings + (doublings == 1 ? ' doubling' : ' doublings') +
			(additions > 0 ? ' and ' + additions + (additions == 1 ? ' addition' : ' additions') : '') +
			' instead of ' + (a - 1) + (a - 1 == 1 ? ' hop' : ' hops') + '. Ed25519 needs about 255 doublings.'));
}

function learnEd25519SignUpdate()
{
	const step = document.querySelector('[data-ed25519-step="sign"]');
	const visual = document.querySelector('[data-role="sign-visual"]');

	if (step == null || visual == null) {return}

	const a = ed25519State.secret;
	const A = ed25519ToyMultiples[a];
	const l = ed25519Toy.l;

	const show = function (name, html) {step.querySelector('[data-role="' + name + '"]').innerHTML = html};

	let signature;

	if (ed25519State.signer == 'reuse')
	{
		const r = ed25519State.reusedR;
		const first = learnEd25519ToySign(a, ed25519State.message, r);
		const second = learnEd25519ToySign(a, ed25519State.message2, r);

		signature = first;
		ed25519State.signatures = [first, second];

		show('r', 'r = ' + r + ', so R = r·B = ' + learnEd25519Point(first.R) + ' both times.');

		show('signature1',
			'h₁ = ' + first.h + ', S₁ = (' + r + ' + ' + first.h + ' × a) mod ' + l + ' = ' + first.S +
			'<br>Signature 1 = (' + learnEd25519Point(first.R) + ', ' + first.S + ')');

		show('signature2',
			'h₂ = ' + second.h + ', S₂ = (' + r + ' + ' + second.h + ' × a) mod ' + l + ' = ' + second.S +
			'<br>Signature 2 = (' + learnEd25519Point(second.R) + ', ' + second.S + ')');

		const both = (learnEd25519ToyVerify(A, ed25519State.message, first).valid && learnEd25519ToyVerify(A, ed25519State.message2, second).valid);

		show('both',
			'<div class="mb-1 fw-bold ' + (both ? 'text-success' : 'text-danger') + '" style="display:flex; align-items:center; gap:8px;">' +
				(both ? ed25519Style.pass : ed25519Style.fail) +
				(both ? 'Yes. Each signature looks fine on its own.' : 'No.') +
			'</div>');
	}
	else
	{
		signature = learnEd25519ToySign(a, ed25519State.message);
		ed25519State.signatures = [signature];

		show('r',
			'r = SHA-512(secret ‖ message) mod ' + l + ' = ' + signature.r + '. ' +
			'Made from the key and the message, so signing needs no random number.');

		show('R', 'R = ' + signature.r + '·B = ' + learnEd25519Point(signature.R));

		show('h', 'h = SHA-512(R ‖ A ‖ message) mod ' + l + ' = ' + signature.h);

		show('S',
			'S = (' + signature.r + ' + ' + signature.h + ' × ' + a + ') mod ' + l +
			' = ' + (signature.r + (signature.h * a)) + ' mod ' + l + ' = ' + signature.S);

		show('signature',
			'(R, S) = (' + learnEd25519Point(signature.R) + ', ' + signature.S + '). ' +
			'In Ed25519, R and S take 32 bytes each.');
	}

	learnEd25519StateSave();

	visual.innerHTML = learnEd25519CloudSVG(
	{
		label: 'The points of the curve, with the base point B, the public key A and the point R marked',
		markers:
		[
			{ point: ed25519Toy.base, label: 'B', colour: ed25519Colour.base },
			{ point: A, label: 'A', colour: ed25519Colour.publicKey },
			{ point: signature.R, label: 'R = ' + signature.r + '·B', colour: ed25519Colour.nonce }
		]
	});
}

function learnEd25519VerifyUpdate()
{
	const step = document.querySelector('[data-ed25519-step="verify"]');
	const visual = document.querySelector('[data-role="verify-visual"]');

	if (step == null || visual == null || ed25519State.signatures == undefined) {return}

	const a = ed25519State.secret;
	const A = ed25519ToyMultiples[a];
	const l = ed25519Toy.l;

	const show = function (name, html) {step.querySelector('[data-role="' + name + '"]').innerHTML = html};

	const result = function (pass, words)
	{
		return '<div class="mb-1 fw-bold ' + (pass ? 'text-success' : 'text-danger') + '" style="display:flex; align-items:center; gap:8px;">' +
					(pass ? ed25519Style.pass : ed25519Style.fail) + words +
				'</div>';
	};

	if (ed25519State.signer == 'reuse')
	{
		const first = ed25519State.signatures[0];
		const second = ed25519State.signatures[1];

		const top = learnEd25519Mod(first.S - second.S, l);
		const bottom = learnEd25519Mod(first.h - second.h, l);

		if (bottom == 0)
		{
			show('solve', 'h₁ and h₂ are both ' + first.h + ', so there is nothing to solve. With only ' + l + ' values this happens about 1 time in ' + l + '.');
			show('result', '<div style="' + ed25519Style.value + '" class="mb-1">Change one of the messages in Step 3.</div>');

			visual.innerHTML = learnEd25519CloudSVG(
			{
				label: 'The points of the curve, with the base point B and the public key A marked',
				markers:
				[
					{ point: ed25519Toy.base, label: 'B', colour: ed25519Colour.base },
					{ point: A, label: 'A', colour: ed25519Colour.publicKey }
				]
			});

			return;
		}

		const recovered = (top * learnEd25519Inverse(bottom, l)) % l;
		const matches = (ed25519ToyMultiples[recovered].x == A.x && ed25519ToyMultiples[recovered].y == A.y);

		console.log('Recovered secret: ' + recovered);

		show('solve',
			'a = (S₁ − S₂) / (h₁ − h₂) mod ' + l + '<br>' +
			'= (' + first.S + ' − ' + second.S + ') / (' + first.h + ' − ' + second.h + ') mod ' + l + '<br>' +
			'= ' + top + ' × ' + learnEd25519Inverse(bottom, l) + ' mod ' + l + ' (dividing by ' + bottom + ' is multiplying by ' + learnEd25519Inverse(bottom, l) + ')<br>' +
			'= ' + recovered);

		show('result', result(!matches,
			(matches
				? 'Recovered a = ' + recovered + ': the secret key. ' + recovered + '·B is the public key A.'
				: 'Recovered ' + recovered + ', which is not the key.')));

		visual.innerHTML = learnEd25519CloudSVG(
		{
			label: 'The points of the curve, with the hops from the base point B to the public key A',
			hops: recovered,
			markers:
			[
				{ point: ed25519Toy.base, label: 'B', colour: ed25519Colour.base },
				{ point: ed25519ToyMultiples[recovered], label: recovered + '·B = A', colour: ed25519Colour.fail }
			]
		});

		return;
	}

	const signature = ed25519State.signatures[0];
	const check = learnEd25519ToyVerify(A, ed25519State.received, signature);
	const tampered = (ed25519State.received != ed25519State.message);

	show('h', 'h = SHA-512(R ‖ A ‖ message) mod ' + l + ' = ' + check.h +
		(tampered && check.h != signature.h ? ' (the signer had ' + signature.h + ')' : ''));

	show('left', signature.S + '·B = ' + learnEd25519Point(check.left));
	show('right', learnEd25519Point(signature.R) + ' + ' + check.h + '·A = ' + learnEd25519Point(check.right));

	if (check.valid && tampered)
	{
		show('result',
			result(true, 'Valid, by luck.') +
			'<div style="' + ed25519Style.value + '" class="mb-1">' +
				'This changed message gives the same h. With only ' + l + ' values that happens about 1 time in ' + l + '. ' +
				'Ed25519 has about 2<sup>252</sup> values of h.' +
			'</div>');
	}
	else
	{
		show('result', result(check.valid,
			(check.valid
				? 'Valid: both sides are the same point.'
				: 'Invalid: the two sides are different points. The message or the signature was changed.')));
	}

	visual.innerHTML = learnEd25519CloudSVG(
	{
		label: 'The points of the curve, with the two sides of the check marked: ' + (check.valid ? 'they are the same point' : 'they are different points'),
		markers:
		[
			{ point: A, label: 'A', colour: ed25519Colour.publicKey },
			{ point: signature.R, label: 'R', colour: ed25519Colour.nonce },
			{ point: check.left, label: (check.valid ? undefined : 'S·B'), colour: ed25519Colour.left },
			{ point: check.right, label: (check.valid ? 'S·B = R + h·A' : 'R + h·A'), colour: (check.valid ? ed25519Colour.pass : ed25519Colour.fail), ring: true }
		]
	});
}

// STEP 5 | BYTES

function learnEd25519Bytes(text)
{
	return Array.from(new TextEncoder().encode(text));
}

function learnEd25519Hex(bytes)
{
	return _.map(bytes, function (byte) {return ('0' + byte.toString(16)).slice(-2)}).join('');
}

// One square per byte; the brighter the square, the bigger the byte

function learnEd25519BytesSVG(bytes, colour, label)
{
	let svg = ['<svg class="ed-bytes" viewBox="0 0 319 9" role="img" aria-label="', label, '">'];

	_.each(bytes, function (byte, index)
	{
		svg.push('<rect x="', (index * 10), '" width="9" height="9" rx="2" fill="', colour, '" fill-opacity="', (0.22 + (0.78 * byte / 255)).toFixed(2), '"/>');
	});

	svg.push('</svg>');

	return svg.join('');
}

// WORDS & NUMBERS

function learnEd25519Point(point)
{
	return '(' + point.x + ', ' + point.y + ')';
}

function learnEd25519Signed(value, places)
{
	const fixed = Math.abs(value).toFixed(places);

	return (value < 0 && Number(fixed) != 0 ? '−' : '') + fixed;
}

function learnEd25519Pair(point)
{
	return '(' + learnEd25519Signed(point.x, 2) + ', ' + learnEd25519Signed(point.y, 2) + ')';
}

function learnEd25519Escape(text)
{
	return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// SLIDERS, TEXT BOXES & DRAGGING
// The steps are drawn again each time, so these listen on the page and act on whatever is there.

function learnEd25519Clear(selector)
{
	const view = document.querySelector(selector);

	if (view != null) {view.innerHTML = ''}
}

document.addEventListener('input', function (event)
{
	const name = (event.target.getAttribute == undefined ? null : event.target.getAttribute('data-ed25519-input'));

	if (name == null) {return}

	if (name == 'bend')
	{
		ed25519State.bend = Number(event.target.value);
		learnEd25519CurveUpdate();
	}

	if (name == 'secret')
	{
		// A new key: the signature below no longer belongs to it

		ed25519State.secret = Number(event.target.value);
		learnEd25519KeysUpdate();
		learnEd25519Clear('#learn-cryptography-ed25519-sign-view');
	}

	if (name == 'message' || name == 'message2')
	{
		ed25519State[name] = event.target.value;
		learnEd25519SignUpdate();
		learnEd25519Clear('#learn-cryptography-ed25519-verify-view');
	}

	if (name == 'received')
	{
		ed25519State.received = event.target.value;
		learnEd25519VerifyUpdate();
	}
});

function learnEd25519DragTo(event)
{
	const svg = document.querySelector('[data-ed25519="curve"]');

	if (svg == null || ed25519Dragging == undefined) {return}

	const matrix = svg.getScreenCTM();

	if (matrix == null) {return}

	const at = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
	const angle = Math.atan2(at.x, -at.y) * 180 / Math.PI;

	ed25519State['angle' + ed25519Dragging] = (angle + 360) % 360;

	learnEd25519CurveUpdate();
}

document.addEventListener('pointerdown', function (event)
{
	const handle = (event.target.closest == undefined ? null : event.target.closest('[data-ed25519-handle]'));

	if (handle == null) {return}

	ed25519Dragging = handle.getAttribute('data-ed25519-handle');

	event.preventDefault();
	handle.focus({ preventScroll: true });
	learnEd25519DragTo(event);
});

document.addEventListener('pointermove', function (event)
{
	if (ed25519Dragging == undefined) {return}

	event.preventDefault();
	learnEd25519DragTo(event);
});

_.each(['pointerup', 'pointercancel'], function (name)
{
	document.addEventListener(name, function ()
	{
		ed25519Dragging = undefined;
	});
});

document.addEventListener('keydown', function (event)
{
	const handle = (event.target.closest == undefined ? null : event.target.closest('[data-ed25519-handle]'));

	if (handle == null) {return}

	const turn = { ArrowRight: 3, ArrowUp: 3, ArrowLeft: -3, ArrowDown: -3 }[event.key];

	if (turn == undefined) {return}

	event.preventDefault();

	const name = 'angle' + handle.getAttribute('data-ed25519-handle');

	ed25519State[name] = (ed25519State[name] + turn + 360) % 360;

	learnEd25519CurveUpdate();
});
