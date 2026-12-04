import { EntityOS } from '/js/entityos.module.class-1.0.0.js';

const eos = new EntityOS();

// dSOCIETY | LEARN-BY-EXAMPLE

// Getting a "foot-hold" on matrix (lattice) cryptography: Learning With Errors (LWE).

// Public key:  A (a random matrix) and b = A·s + e (mod q)
// Private key: s (a short vector of small numbers)
// Noise:       e (small random numbers, thrown away)

// Without e, anyone can recover s with Gaussian elimination.
// With e, recovering s is the LWE problem - believed hard, even for quantum computers.
// ML-KEM (FIPS 203) and ML-DSA (FIPS 204) are built on a structured version (Module-LWE).

// This is a toy: one bit per ciphertext, tiny sizes, no protection against active attacks.
// Never use it to protect anything.

// Code is free to use.
// It is only provided as to aid learning.

const matrixParameters =
{
	toy: {q: 97, n: 4, m: 8, eta: 1},
	mlkem: {q: 3329, n: 8, m: 16, eta: 2},
	noisy: {q: 97, n: 4, m: 16, eta: 12}
};

const matrixMessageBytesMax = 32;

const matrixStyle =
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
		name: 'learn-cryptography-matrix-create',
		code: function ()
		{
			console.log('Step 1 | Create LWE keys.');

			const parametersID = eos.get(
			{
				scope: 'learn-cryptography-matrix',
				context: 'parameters',
				valueDefault: 'toy'
			});

			const p = matrixParameters[parametersID] || matrixParameters.toy;

			// A: m × n uniformly random numbers mod q (public)
			// s: n small numbers in [-eta, eta] (private)
			// e: m small numbers in [-eta, eta] (noise, thrown away in real life)

			var A = [];
			var s = [];
			var e = [];
			var b = [];

			for (var j = 0; j < p.n; j++) {s.push(learnMatrixRandomSmall(p.eta))}

			for (var i = 0; i < p.m; i++)
			{
				var row = [];
				for (var j = 0; j < p.n; j++) {row.push(learnMatrixRandomBelow(p.q))}
				A.push(row);
				e.push(learnMatrixRandomSmall(p.eta));
				b.push(learnMatrixMod(learnMatrixDot(row, s) + e[i], p.q));
			}

			const keys = {parametersID: parametersID, parameters: p, A: A, s: s, e: e, b: b};

			eos.set(
			{
				scope: 'learn-cryptography-matrix',
				context: 'keys',
				value: keys
			});

			console.log(keys);

			var learnMatrixView = eos.view();

			learnMatrixView.add(
			[
				'<div style="', matrixStyle.panel, '" class="w-md-100 mt-2 mb-4">',
					'<h4 class="fw-bold mb-3 mt-1">Step 1 | Create Keys (q = ', learnMatrixNumber(p.q), ', n = ', p.n, ', m = ', p.m, ', noise ±', p.eta, ')</h4>',
					'<div class="" style="', matrixStyle.label, '">b = A · s + e (mod q)</div>',
					'<pre style="', matrixStyle.pre, '" class="mb-1">', learnMatrixEquation(keys), '</pre>',
					'<div class="" style="', matrixStyle.label, '">Public Key</div>',
					'<div style="', matrixStyle.value, '" class="mb-1">',
						'A (', p.m, ' × ', p.n, ' random numbers mod ', p.q, ') and b. ',
						'In ML-KEM, A is expanded from a 32-byte seed, so only the seed and b are published.',
					'</div>',
					'<div class="" style="', matrixStyle.label, '">Private Key</div>',
					'<div style="', matrixStyle.value, '" class="mb-1">',
						's = ', learnMatrixVector(s), ' (each between −', p.eta, ' and ', p.eta, ')',
					'</div>',
					'<div class="" style="', matrixStyle.label, '">Noise</div>',
					'<div style="', matrixStyle.value, '" class="mb-1">',
						'e = ', learnMatrixVector(e), ' is thrown away. It is shown here only to see what it does.',
					'</div>',
				'</div>'
			]);

			learnMatrixView.add(
			[
				'<div style="', matrixStyle.panel, '" class="w-md-100 mt-2 mb-4">',
					'<h4 class="fw-bold mb-3 mt-1">Step 2 | Encrypt a Message with the Public Key</h4>',
					'<div class="" style="', matrixStyle.label, '">Message (up to ', matrixMessageBytesMax, ' bytes)</div>',
					'<div class="mb-1">',
						'<input class="form-control entityos-text border border-info" data-scope="learn-cryptography-matrix-encrypt"',
							' data-context="message" value="dSociety" maxlength="', matrixMessageBytesMax, '">',
					'</div>',
				'</div>',
				'<button type="button" class="btn btn-sm btn-outline-primary text-light entityos-click mb-2"',
					' data-controller="learn-cryptography-matrix-encrypt" style="width: 200px;">',
					'Encrypt',
				'</button>',
				'<div id="learn-cryptography-matrix-encrypt-view"></div>'
			]);

			learnMatrixView.render('#learn-cryptography-matrix-view');
		}
	},
	{
		name: 'learn-cryptography-matrix-encrypt',
		code: function ()
		{
			console.log('Step 2 | Encrypt.');

			const keys = eos.get(
			{
				scope: 'learn-cryptography-matrix',
				context: 'keys'
			});

			if (keys == undefined) {return}

			const p = keys.parameters;
			const half = Math.floor(p.q / 2);

			// Read the message straight from the input: the entityOS text store URL-encodes it.
			var message = $('input[data-scope="learn-cryptography-matrix-encrypt"][data-context="message"]').val();

			if (message == undefined || message == '') {message = 'dSociety'}

			var bytes = new TextEncoder().encode(message).slice(0, matrixMessageBytesMax);
			var bits = [];

			bytes.forEach(function (byte)
			{
				for (var k = 7; k >= 0; k--) {bits.push((byte >> k) & 1)}
			});

			// For each bit: pick a random set of rows (r), add them up.
			// u = rᵀA, v = rᵀb + bit × ⌊q/2⌋ (mod q)

			var ciphertext = bits.map(function (bit)
			{
				var r = [];
				for (var i = 0; i < p.m; i++) {r.push(learnMatrixRandomBelow(2))}

				var u = [];
				for (var j = 0; j < p.n; j++)
				{
					var sum = 0;
					for (var i = 0; i < p.m; i++) {sum += r[i] * keys.A[i][j]}
					u.push(learnMatrixMod(sum, p.q));
				}

				var v = learnMatrixMod(learnMatrixDot(r, keys.b) + (bit * half), p.q);

				return {u: u, v: v, r: r, bit: bit};
			});

			const encrypted = {message: message, bytes: Array.from(bytes), bits: bits, ciphertext: ciphertext};

			eos.set(
			{
				scope: 'learn-cryptography-matrix',
				context: 'encrypted',
				value: encrypted
			});

			console.log(encrypted);

			const first = ciphertext[0];
			const numbers = ciphertext.length * (p.n + 1);

			var learnMatrixEncryptView = eos.view();

			learnMatrixEncryptView.add(
			[
				'<div style="', matrixStyle.panel, '" class="w-md-100 mt-2 mb-4">',
					'<h4 class="fw-bold mb-3 mt-1">Step 3 | Ciphertext (one (u, v) pair per bit)</h4>',
					'<div class="" style="', matrixStyle.label, '">Message</div>',
					'<div style="', matrixStyle.value, '" class="mb-1">', learnMatrixEscape(message), '</div>',
					'<div class="" style="', matrixStyle.label, '">Bits (', bits.length, ')</div>',
					'<div style="', matrixStyle.value, '" class="mb-1">', learnMatrixBits(bits), '</div>',
					'<div class="mt-2" style="', matrixStyle.label, '">Bit 1 = ', first.bit, ' | r: pick random rows to add up</div>',
					'<div style="', matrixStyle.value, '" class="mb-1">r = ', learnMatrixVector(first.r), '</div>',
					'<div class="" style="', matrixStyle.label, '">u = rᵀ · A (mod ', p.q, ')</div>',
					'<div style="', matrixStyle.value, '" class="mb-1">u = ', learnMatrixVector(first.u), '</div>',
					'<div class="" style="', matrixStyle.label, '">v = rᵀ · b + bit × ⌊q/2⌋ (mod ', p.q, '), with ⌊q/2⌋ = ', half, '</div>',
					'<div style="', matrixStyle.value, '" class="mb-1">v = ', first.v, '</div>',
					'<div class="mt-2" style="', matrixStyle.label, '">Size</div>',
					'<div style="', matrixStyle.value, '" class="mb-1">',
						bits.length, ' bits → ', bits.length, ' × (', p.n, ' + 1) = ', learnMatrixNumber(numbers), ' numbers mod ', p.q, '. ',
						'ML-KEM carries a whole 256-bit key in one ciphertext by using polynomials (ML-KEM-768: 1,088 bytes).',
					'</div>',
				'</div>',
				'<button type="button" class="btn btn-sm btn-outline-primary text-light entityos-click mb-2"',
					' data-controller="learn-cryptography-matrix-decrypt" style="width: 200px;">',
					'Decrypt with s',
				'</button>',
				'<div id="learn-cryptography-matrix-decrypt-view"></div>'
			]);

			learnMatrixEncryptView.render('#learn-cryptography-matrix-encrypt-view');
		}
	},
	{
		name: 'learn-cryptography-matrix-decrypt',
		code: function ()
		{
			console.log('Step 4 | Decrypt.');

			const keys = eos.get(
			{
				scope: 'learn-cryptography-matrix',
				context: 'keys'
			});

			const encrypted = eos.get(
			{
				scope: 'learn-cryptography-matrix',
				context: 'encrypted'
			});

			if (keys == undefined || encrypted == undefined) {return}

			const p = keys.parameters;
			const half = Math.floor(p.q / 2);
			const quarter = p.q / 4;

			// d = v − u·s = rᵀe + bit × ⌊q/2⌋ (mod q)
			// Near 0 → 0. Near q/2 → 1. Works while the hidden noise rᵀe stays within about ±q/4.

			var noiseMin = Infinity;
			var noiseMax = -Infinity;
			var errors = 0;

			var decrypted = encrypted.ciphertext.map(function (c)
			{
				var d = learnMatrixMod(c.v - learnMatrixDot(c.u, keys.s), p.q);
				var bit = (Math.abs(learnMatrixCentre(d, p.q)) > quarter) ? 1 : 0;
				var noise = learnMatrixDot(c.r, keys.e);

				noiseMin = Math.min(noiseMin, noise);
				noiseMax = Math.max(noiseMax, noise);

				if (bit != c.bit) {errors++}

				return {d: d, bit: bit, noise: noise};
			});

			var bytes = [];

			for (var i = 0; i < decrypted.length; i += 8)
			{
				var byte = 0;
				for (var k = 0; k < 8; k++) {byte = (byte << 1) | decrypted[i + k].bit}
				bytes.push(byte);
			}

			const text = new TextDecoder('utf-8', {fatal: false}).decode(new Uint8Array(bytes));
			const first = decrypted[0];
			const firstNearest = (first.bit == 1 ? 'nearer ⌊q/2⌋ = ' + half : 'nearer 0');

			console.log({text: text, errors: errors, noiseMin: noiseMin, noiseMax: noiseMax});

			var learnMatrixDecryptView = eos.view();

			learnMatrixDecryptView.add(
			[
				'<div style="', matrixStyle.panel, '" class="w-md-100 mt-2 mb-4">',
					'<h4 class="fw-bold mb-3 mt-1">Step 4 | Decrypt with the Private Key s</h4>',
					'<div class="" style="', matrixStyle.label, '">Bit 1 | d = v − u · s (mod ', p.q, ')</div>',
					'<div style="', matrixStyle.value, '" class="mb-1">',
						'd = ', first.d, ' → ', firstNearest, ' → ', first.bit,
					'</div>',
					'<div class="" style="', matrixStyle.label, '">Why it works</div>',
					'<div style="', matrixStyle.value, '" class="mb-1">',
						'v − u · s leaves bit × ⌊q/2⌋ plus the hidden noise rᵀ · e = ', first.noise, '. ',
						'Rounding removes the noise while it stays within about ±q/4 = ±', Math.floor(quarter), '.',
					'</div>',
					'<div class="" style="', matrixStyle.label, '">Noise across all bits</div>',
					'<div style="', matrixStyle.value, '" class="mb-1">',
						noiseMin, ' to ', noiseMax, ' (limit ±', Math.floor(quarter), ')',
					'</div>',
					'<div class="" style="', matrixStyle.label, '">Decrypted</div>',
					'<div style="', matrixStyle.value, '" class="mb-1">', learnMatrixEscape(text), '</div>',
					'<div class="" style="', matrixStyle.label, '">Result</div>',
					'<div class="mb-1 fw-bold ', (errors == 0 ? 'text-success' : 'text-danger'), '" style="display:flex; align-items:center; gap:8px;">',
						(errors == 0 ? matrixStyle.pass : matrixStyle.fail),
						(errors == 0 ? 'All ' + decrypted.length + ' bits correct' : errors + ' of ' + decrypted.length + ' bits wrong'),
					'</div>'
			]);

			if (errors != 0)
			{
				learnMatrixDecryptView.add(
				[
					'<div style="', matrixStyle.value, '" class="mb-1">',
						'Too much noise: some bits drifted past ±q/4 and rounded the wrong way. ',
						'Real schemes pick q and η so this almost never happens (for ML-KEM, fewer than 1 in 2^128).',
					'</div>'
				]);
			}

			learnMatrixDecryptView.add(
			[
				'</div>',
				'<button type="button" class="btn btn-sm btn-outline-primary text-light entityos-click mb-2"',
					' data-controller="learn-cryptography-matrix-attack" style="width: 200px;">',
					'Attack without s',
				'</button>',
				'<div id="learn-cryptography-matrix-attack-view"></div>'
			]);

			learnMatrixDecryptView.render('#learn-cryptography-matrix-decrypt-view');
		}
	},
	{
		name: 'learn-cryptography-matrix-attack',
		code: function ()
		{
			console.log('Step 5 | Attack with only the public key.');

			const keys = eos.get(
			{
				scope: 'learn-cryptography-matrix',
				context: 'keys'
			});

			if (keys == undefined) {return}

			const p = keys.parameters;

			// 1. Linear algebra on the real public key (with noise)
			const linear = learnMatrixLinearAttack(keys.A, keys.b, p.q);

			// 2. The same attack if there were no noise (e = 0)
			const bNoNoise = keys.A.map(function (row) {return learnMatrixMod(learnMatrixDot(row, keys.s), p.q)});
			const linearNoNoise = learnMatrixLinearAttack(keys.A, bNoNoise, p.q);

			// 3. Try every small secret
			const guess = learnMatrixGuessAttack(keys);

			const linearFound = (linear.s != undefined && learnMatrixSame(linear.s, keys.s));
			const noNoiseFound = (linearNoNoise.s != undefined && learnMatrixSame(linearNoNoise.s, keys.s));
			const guessFound = learnMatrixSame(guess.best, keys.s);

			console.log({linear: linear, linearNoNoise: linearNoNoise, guess: guess});

			var learnMatrixAttackView = eos.view();

			learnMatrixAttackView.add(
			[
				'<div style="', matrixStyle.panel, '" class="w-md-100 mt-2 mb-4">',
					'<h4 class="fw-bold mb-3 mt-1">Step 5 | Attack with Only the Public Key</h4>',
					'<div class="" style="', matrixStyle.label, '">Real private key</div>',
					'<div style="', matrixStyle.value, '" class="mb-1">s = ', learnMatrixVector(keys.s), '</div>',

					'<div class="mt-3" style="', matrixStyle.label, '">1 | Solve A · s′ = b with Gaussian elimination (', p.n, ' of the ', p.m, ' rows)</div>',
					'<div style="', matrixStyle.value, '" class="mb-1">',
						's′ = ', (linear.s != undefined ? learnMatrixVector(linear.s) : 'no solution'), ' · fits ', linear.fits, ' of ', p.m, ' rows',
					'</div>',
					learnMatrixVerdict(linearFound,
						'Recovered s',
						'Not the secret: the noise e scrambles the answer'),

					'<div class="mt-3" style="', matrixStyle.label, '">2 | The same attack if e were 0</div>',
					'<div style="', matrixStyle.value, '" class="mb-1">',
						's′ = ', (linearNoNoise.s != undefined ? learnMatrixVector(linearNoNoise.s) : 'no solution'), ' · fits ', linearNoNoise.fits, ' of ', p.m, ' rows',
					'</div>',
					learnMatrixVerdict(noNoiseFound,
						'Recovered s: without noise this is school algebra',
						'Not recovered'),

					'<div class="mt-3" style="', matrixStyle.label, '">3 | Try every small secret: (2η + 1)^n = ', (2 * p.eta + 1), '^', p.n, ' = ', learnMatrixNumber(guess.candidates), ' candidates</div>',
					'<div style="', matrixStyle.value, '" class="mb-1">',
						'Best fit s′ = ', learnMatrixVector(guess.best), ' in ', learnMatrixNumber(guess.milliseconds), ' ms',
					'</div>',
					learnMatrixVerdict(guessFound,
						'Recovered s: at toy size, guessing works',
						'Best fit is not the secret: with this much noise, other guesses fit as well'),

					'<div class="mt-3" style="', matrixStyle.label, '">At real size</div>',
					'<div style="', matrixStyle.value, '" class="mb-1">',
						'ML-KEM-768 has 768 secret coefficients, each one of 5 values: 5^768, about 10^537 candidates. ',
						'Real attacks use lattice reduction rather than guessing, and at these sizes they are still far out of reach. ',
						'Security comes from the noise and the size together.',
					'</div>',
				'</div>'
			]);

			learnMatrixAttackView.render('#learn-cryptography-matrix-attack-view');
		}
	}
]);

// Gaussian elimination mod q on n rows of A (q is prime, so every non-zero number has an inverse).
// Tries row windows until it finds an invertible n × n block.

function learnMatrixLinearAttack(A, b, q)
{
	var n = A[0].length;
	var m = A.length;
	var s;

	for (var start = 0; start + n <= m && s == undefined; start++)
	{
		s = learnMatrixSolve(A.slice(start, start + n), b.slice(start, start + n), q);
	}

	var fits = 0;

	if (s != undefined)
	{
		s = s.map(function (x) {return learnMatrixCentre(x, q)});

		for (var i = 0; i < m; i++)
		{
			if (learnMatrixMod(learnMatrixDot(A[i], s) - b[i], q) == 0) {fits++}
		}
	}

	return {s: s, fits: fits};
}

function learnMatrixSolve(M, y, q)
{
	var n = M.length;
	var a = M.map(function (row, i) {return row.slice().concat([y[i]])});

	for (var col = 0; col < n; col++)
	{
		var pivot = -1;

		for (var r = col; r < n; r++)
		{
			if (learnMatrixMod(a[r][col], q) != 0) {pivot = r; break}
		}

		if (pivot == -1) {return undefined}

		var swap = a[col]; a[col] = a[pivot]; a[pivot] = swap;

		var inverse = learnMatrixPow(a[col][col], q - 2, q);

		for (var k = col; k <= n; k++) {a[col][k] = learnMatrixMod(a[col][k] * inverse, q)}

		for (var r = 0; r < n; r++)
		{
			if (r != col && a[r][col] != 0)
			{
				var factor = a[r][col];
				for (var k = col; k <= n; k++) {a[r][k] = learnMatrixMod(a[r][k] - (factor * a[col][k]), q)}
			}
		}
	}

	return a.map(function (row) {return row[n]});
}

// Brute force: every s with entries in [-eta, eta]; keep the one whose residual b − A·s is smallest.

function learnMatrixGuessAttack(keys)
{
	var p = keys.parameters;
	var base = (2 * p.eta) + 1;
	var candidates = Math.pow(base, p.n);
	var start = performance.now();
	var bestScore = Infinity;
	var best;
	var candidate = new Array(p.n);

	for (var index = 0; index < candidates; index++)
	{
		var rest = index;
		for (var j = 0; j < p.n; j++)
		{
			candidate[j] = (rest % base) - p.eta;
			rest = Math.floor(rest / base);
		}

		var score = 0;

		for (var i = 0; i < p.m && score < bestScore; i++)
		{
			var residual = learnMatrixCentre(keys.b[i] - learnMatrixDot(keys.A[i], candidate), p.q);
			score += residual * residual;
		}

		if (score < bestScore)
		{
			bestScore = score;
			best = candidate.slice();
		}
	}

	return {candidates: candidates, best: best, milliseconds: Math.round(performance.now() - start)};
}

function learnMatrixEquation(keys)
{
	var p = keys.parameters;
	var A = keys.A, s = keys.s, e = keys.e, b = keys.b;
	var widthQ = String(p.q - 1).length;
	var widthSmall = Math.max.apply(null, s.concat(e).map(function (x) {return String(x).length}));
	var widthA = 4 + (p.n * widthQ) + (p.n - 1);
	var widthS = widthSmall + 4;
	var widthB = widthQ + 4;
	var opRow = Math.min(Math.floor((p.m - 1) / 2), p.n - 1);

	function cell(value, width) {return '[ ' + String(value).padStart(width) + ' ]'}

	function heading(label, width)
	{
		var left = Math.max(0, Math.floor((width - label.length) / 2));
		return (' '.repeat(left) + label).padEnd(width);
	}

	var lines = [heading('A', widthA) + '   ' + heading('s', widthS) + '   ' + heading('e', widthS) + '   ' + heading('b', widthB)];

	for (var i = 0; i < p.m; i++)
	{
		var op = (i == opRow);

		lines.push(
			'[ ' + A[i].map(function (x) {return String(x).padStart(widthQ)}).join(' ') + ' ]' +
			(op ? ' · ' : '   ') +
			(i < p.n ? cell(s[i], widthSmall) : ' '.repeat(widthS)) +
			(op ? ' + ' : '   ') +
			cell(e[i], widthSmall) +
			(op ? ' = ' : '   ') +
			cell(b[i], widthQ));
	}

	lines.push('');
	lines.push('A, b: public key   s: private key   e: noise');

	return lines.join('\n');
}

function learnMatrixVerdict(ok, okText, failText)
{
	return [
		'<div class="mb-1 fw-bold ', (ok ? 'text-success' : 'text-danger'), '" style="display:flex; align-items:center; gap:8px;">',
			(ok ? matrixStyle.pass : matrixStyle.fail), (ok ? okText : failText),
		'</div>'
	].join('');
}

function learnMatrixRandomBelow(max)
{
	// Uniform in [0, max) using rejection sampling, so no number is favoured.
	var limit = Math.floor(0x100000000 / max) * max;
	var value = new Uint32Array(1);

	do {crypto.getRandomValues(value)} while (value[0] >= limit);

	return value[0] % max;
}

function learnMatrixRandomSmall(eta)
{
	return learnMatrixRandomBelow((2 * eta) + 1) - eta;
}

function learnMatrixMod(x, q)
{
	return ((x % q) + q) % q;
}

function learnMatrixCentre(x, q)
{
	x = learnMatrixMod(x, q);
	return (x > q / 2) ? x - q : x;
}

function learnMatrixPow(base, exponent, q)
{
	var result = 1;
	base = learnMatrixMod(base, q);

	while (exponent > 0)
	{
		if (exponent & 1) {result = learnMatrixMod(result * base, q)}
		base = learnMatrixMod(base * base, q);
		exponent = exponent >> 1;
	}

	return result;
}

function learnMatrixDot(x, y)
{
	var sum = 0;
	for (var i = 0; i < x.length; i++) {sum += x[i] * y[i]}
	return sum;
}

function learnMatrixSame(x, y)
{
	return (x != undefined && y != undefined && x.length == y.length && x.every(function (v, i) {return v == y[i]}));
}

function learnMatrixVector(values)
{
	return '[' + values.join(', ') + ']';
}

function learnMatrixBits(bits)
{
	var groups = [];
	for (var i = 0; i < bits.length; i += 8) {groups.push(bits.slice(i, i + 8).join(''))}
	return groups.join(' ');
}

function learnMatrixNumber(value)
{
	return Number(value).toLocaleString('en');
}

function learnMatrixEscape(text)
{
	return String(text)
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');
}
