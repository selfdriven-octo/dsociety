import { EntityOS } from '/js/entityos.module.class-1.0.0.js';
const eos = new EntityOS();

// dSOCIETY | LEARN-BY-EXAMPLE | CARDANO 2.0.5

// Getting a "foot-hold" on the Cardano tech by connecting to a wallet and querying on-chain data.

// Code is free to use (CC0).
// It is only provided as to aid learning about connecting to the Cardano blockchain/wallet.
// To that purpose it uses Javascript in its simplest form, so as to keep focus on the blockchain/wallet conceptual learning.
// Recommend using resources @ https://cardano.build if plan to build a production-grade app.

// Each of the wallets have their own code files loaded into the browser by the wallet's browser extension.
// They all expose the same functions (methods) based on the CIP-30 standard:
// https://cips.cardano.org/cip/CIP-30
// In the example if you look at the wallet variable in the browser console you will see the methods. i.e. console.log(wallet)
// e.g. const balance = await wallet.getBalance() - balance being the data returned by the wallet.

// The data is in the CBOR format - which is used to store data on Cardano and transfer it over http(s).
// This example uses entityos._util.hex.CBORtoArray (which uses the cbor.js library) to decode it,
// and a tiny CBOR encoder (below) to build a transaction, so you can see exactly what goes into one.

// 2.0.5
// - Fixed: an empty wallet (no UTxOs) crashed with "Cannot read properties of null (reading 'map')".
// - Fixed: wallet names in the Connect popover were white text on the new white popover.
// - Fixed: addresses and Send ADA used typhonjs & BigNumber, which the page no longer loads;
//   addresses are now converted to bech32 here, and the transaction is built in plain CBOR.
// - Fixed: totals were added into the first UTxO object, so Send ADA used a wrong input amount.
// - Fixed: only the last token of each policy was listed.
// - Fixed: Send ADA sent to a fixed outside address and had no change output or real fee; it now sends to yourself.
// - Fixed: token names from the chain were put into the page as HTML; all values are now escaped.
// - Fixed: duplicate id="learn-connect" on buttons, unclosed markup, "There no wallets".
// - Fixed: Send ADA never ran - entityOS skipped it because it was an async function (see the end of this file).
// - Show details: everything logged to the console is also shown on the page (needs the page's #learn-details-log;
//   the page opens and closes the panel).
// - Wallets are found by polling window.cardano (any CIP-30 wallet), not by a fixed 2 second wait.
// - The wallet is enabled once and reused; errors (e.g. you decline the connection) are shown on the page.

// ---------------------------------------------------------------------------------------------
// HELPERS
// ---------------------------------------------------------------------------------------------

function hexToBytes(hex)
{
	var bytes = new Uint8Array(hex.length / 2);
	for (var i = 0; i < bytes.length; i++) { bytes[i] = parseInt(hex.substr(i * 2, 2), 16) }
	return bytes;
}

function bytesToHex(bytes)
{
	return Array.from(bytes).map(function (byte) { return Number(byte).toString(16).padStart(2, '0') }).join('');
}

function toNumber(value)
{
	return Number(value || 0);
}

function sleep(ms)
{
	return new Promise(function (resolve) { setTimeout(resolve, ms) });
}

function walletErrorText(error)
{
	// CIP-30 wallets reject with {code, info}; other errors are normal Javascript errors.
	if (error == undefined) { return 'Unknown error' }
	return error.info || error.message || JSON.stringify(error);
}

// Decode CBOR (hex) to Javascript data. An empty string has nothing to decode.
function decodeCBOR(hex)
{
	if (!_.isString(hex) || hex == '') { return undefined }
	return entityos._util.hex.CBORtoArray(hex);
}

// The cbor.js decoder turns a map key that is a byte string into text like "171,205" (the byte values).
// This turns it back into hex, e.g. "abcd".
function bytesKeyToHex(key)
{
	if (key instanceof Uint8Array) { return bytesToHex(key) }
	if (key === '') { return '' }
	return bytesToHex(String(key).split(',').map(Number));
}

// Token (asset) names are bytes. Most are UTF-8 text, CIP-68 names start with a 4 byte label,
// and some are just bytes - in which case we show the hex.
const CIP68_LABELS = { '000643b0': '(100) ', '000de140': '(222) ', '0014df10': '(333) ', '001bc280': '(444) ' };

function assetNameToText(nameHex)
{
	if (nameHex == '') { return '(no name)' }

	var label = '';
	var hex = nameHex;

	if (CIP68_LABELS[hex.substr(0, 8)] != undefined)
	{
		label = CIP68_LABELS[hex.substr(0, 8)];
		hex = hex.substr(8);
	}

	try
	{
		var text = new TextDecoder('utf-8', { fatal: true }).decode(hexToBytes(hex));
		if (text != '' && !/[\u0000-\u001f\u007f]/.test(text)) { return label + text }
	}
	catch (error) {}

	return nameHex;
}

// A multi-asset value is a map: policy id -> (asset name -> amount)
function parseMultiAsset(multiAsset)
{
	var tokens = [];

	_.each(_.keys(multiAsset), function (policyKey)
	{
		var policyAssets = multiAsset[policyKey];

		_.each(_.keys(policyAssets), function (nameKey)
		{
			var nameHex = bytesKeyToHex(nameKey);

			tokens.push(
			{
				policy: bytesKeyToHex(policyKey),
				nameHex: nameHex,
				name: assetNameToText(nameHex),
				amount: toNumber(policyAssets[nameKey])
			});
		});
	});

	return tokens;
}

// A UTxO from getUtxos() is CBOR: [input, output]
// input  = [transaction id (32 bytes), output index]
// output = [address, value] (older format) or {0: address, 1: value, ...} (newer format)
// value  = lovelace, or [lovelace, multi-asset map] when the UTxO also holds tokens
function parseUtxo(utxoHex)
{
	var data = decodeCBOR(utxoHex);
	var input = data[0];
	var output = data[1];
	var value = output[1];

	return {
		id: bytesToHex(input[0]),
		index: input[1],
		address: bytesToHex(output[0]),
		lovelace: toNumber(_.isArray(value) ? value[0] : value),
		tokens: _.isArray(value) ? parseMultiAsset(value[1]) : []
	};
}

// Bech32 - the human readable address format, e.g. addr1... or stake1...
// https://cips.cardano.org/cip/CIP-19 (address header) & https://cips.cardano.org/cip/CIP-5 (prefixes)
const BECH32_CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';

function bech32Polymod(values)
{
	const GENERATOR = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
	var checksum = 1;

	_.each(values, function (value)
	{
		var top = checksum >> 25;
		checksum = ((checksum & 0x1ffffff) << 5) ^ value;
		for (var i = 0; i < 5; i++) { if ((top >> i) & 1) { checksum ^= GENERATOR[i] } }
	});

	return checksum;
}

function bech32Encode(prefix, bytes)
{
	// Re-group the 8-bit bytes into 5-bit "words" (one bech32 character each).
	var words = [];
	var accumulator = 0;
	var bits = 0;

	_.each(bytes, function (byte)
	{
		accumulator = ((accumulator << 8) | byte) & 0xfff;
		bits += 8;
		while (bits >= 5) { bits -= 5; words.push((accumulator >> bits) & 31) }
	});

	if (bits > 0) { words.push((accumulator << (5 - bits)) & 31) }

	var prefixExpanded = _.concat(
		_.map(prefix, function (char) { return char.charCodeAt(0) >> 5 }),
		0,
		_.map(prefix, function (char) { return char.charCodeAt(0) & 31 }));

	var polymod = bech32Polymod(_.concat(prefixExpanded, words, [0, 0, 0, 0, 0, 0])) ^ 1;

	var checksum = [];
	for (var i = 0; i < 6; i++) { checksum.push((polymod >> (5 * (5 - i))) & 31) }

	return prefix + '1' + _.map(_.concat(words, checksum), function (word) { return BECH32_CHARSET[word] }).join('');
}

// CIP-30 returns addresses as hex bytes. The first byte (header) says the type of address and the network.
function addressToBech32(addressHex)
{
	if (!_.isString(addressHex) || addressHex == '') { return '' }
	if (/^(addr|stake)/.test(addressHex)) { return addressHex } // already bech32

	var bytes = hexToBytes(addressHex);
	var type = bytes[0] >> 4;          // 0-7 payment addresses, 14-15 stake (reward) addresses, 8 Byron
	var networkId = bytes[0] & 0x0f;   // 1 = mainnet, 0 = a test network

	var prefix;
	if (type <= 7) { prefix = 'addr' }
	else if (type == 14 || type == 15) { prefix = 'stake' }
	else { return addressHex } // Byron addresses use base58, not bech32

	if (networkId == 0) { prefix = prefix + '_test' }

	return bech32Encode(prefix, bytes);
}

function addressInfo(addressHex)
{
	return { hex: addressHex, address: addressToBech32(addressHex) };
}

// A tiny CBOR encoder - just enough to build a simple transaction.
// Each function returns hex. The first byte(s) say the type (unsigned int, bytes, array, map) and the length/value.
function cborHead(majorType, value)
{
	var first = majorType << 5;
	if (value < 24) { return (first | value).toString(16).padStart(2, '0') }
	if (value < 0x100) { return (first | 24).toString(16) + value.toString(16).padStart(2, '0') }
	if (value < 0x10000) { return (first | 25).toString(16) + value.toString(16).padStart(4, '0') }
	if (value < 0x100000000) { return (first | 26).toString(16) + value.toString(16).padStart(8, '0') }
	return (first | 27).toString(16) + BigInt(value).toString(16).padStart(16, '0');
}

const cbor =
{
	uint: function (value) { return cborHead(0, value) },
	bytes: function (hex) { return cborHead(2, hex.length / 2) + hex },
	array: function (items) { return cborHead(4, items.length) + items.join('') },
	map: function (entries) { return cborHead(5, entries.length) + _.map(entries, function (entry) { return entry[0] + entry[1] }).join('') },
	true: 'f5',
	null: 'f6'
};

// Explorer links - network id 0 can be Preprod or Preview, the wallet doesn't say which; Preprod is assumed.
function explorerURL(networkId)
{
	return (networkId == 1 ? 'https://cardanoscan.io' : 'https://preprod.cardanoscan.io');
}

function networkCaption(networkId)
{
	return (networkId == 1 ? 'Mainnet' : 'Test network (Preprod or Preview)');
}

function formatADA(lovelace)
{
	return (toNumber(lovelace) / 1000000).toLocaleString(undefined, { maximumFractionDigits: 6 });
}

function showLearnView(html)
{
	$('#learn-view').html(html);
}

// SHOW DETAILS
// Everything logged to the console is also added to the "Show details" panel on the page (#learn-details-log),
// so you can follow what the page and the wallet send each other without opening the browser's dev tools.

const details = [];
var detailsInitLength = 0;

// Turn a value into text for the panel. Byte strings (Uint8Array) are shown as hex, e.g. h'abcd'.
function formatDetail(value)
{
	if (value === undefined) { return 'undefined' }
	if (_.isString(value)) { return value }

	try
	{
		return JSON.stringify(value, function (key, item)
		{
			if (ArrayBuffer.isView(item)) { return 'h\'' + bytesToHex(item) + '\'' }
			if (typeof item == 'function') { return '[function]' }
			if (typeof item == 'bigint') { return item.toString() }
			return item;
		}, 2);
	}
	catch (error)
	{
		return String(value);
	}
}

// A console.table as text, with long values shortened.
function formatTable(rows)
{
	if (_.isEmpty(rows)) { return '(none)' }

	var columns = _.uniq(_.flatMap(rows, _.keys));

	var table = _.map(rows, function (row)
	{
		return _.map(columns, function (column)
		{
			var text = (row[column] === undefined ? '' : formatDetail(row[column]));
			return (text.length > 24 ? text.substr(0, 12) + '…' + text.substr(-8) : text);
		});
	});

	var widths = _.map(columns, function (column, index)
	{
		return _.max(_.concat(column.length, _.map(table, function (cells) { return cells[index].length })));
	});

	function line(cells)
	{
		return _.map(cells, function (text, index) { return _.padEnd(text, widths[index]) }).join('  ');
	}

	return _.concat(line(columns), _.map(table, line)).join('\n');
}

function addDetail(text, type)
{
	details.push({ text: text, type: type });
	renderDetails();
}

function renderDetails()
{
	$('#learn-details-log').html(_.map(details, function (detail, index)
	{
		var text = _.escape(detail.text);

		if (detail.type == 'heading')
		{
			return (index == 0 ? '' : '\n') + '<span style="color:var(--d2, #ffa868); font-weight:600;">' + text + '</span>';
		}

		if (detail.type == 'error')
		{
			return '<span style="color:#ff8a8a;">' + text + '</span>';
		}

		return text;
	}).join('\n'));
}

// Use these instead of console.log / console.table - they do both.
function log()
{
	var items = Array.from(arguments);
	console.log.apply(console, items);
	addDetail(_.map(items, formatDetail).join(' '));
}

function logHeading(text)
{
	console.log('## ' + text);
	addDetail('## ' + text, 'heading');
}

function logTable(rows)
{
	console.table(rows);
	addDetail(formatTable(rows));
}

// The functions a wallet API object offers (they can be on the object or its prototype).
function apiFunctionNames(api)
{
	var names = [];

	for (var key in api) { if (typeof api[key] == 'function') { names.push(key) } }

	if (names.length == 0 && api != undefined)
	{
		names = _.filter(Object.getOwnPropertyNames(Object.getPrototypeOf(api)), function (name)
		{
			return name != 'constructor' && typeof api[name] == 'function';
		});
	}

	return names;
}

function showError(selector, title, error)
{
	console.log(error);
	addDetail(title + ' ' + walletErrorText(error), 'error');

	$(selector).html(
		'<div class="mt-4 text-danger" style="font-size:1rem;"><strong>' + _.escape(title) + '</strong><br>' +
		_.escape(walletErrorText(error)) + '</div>');
}

// Enable (connect to) a wallet once and reuse the API object it returns.
// The first enable() asks you to approve the connection in the wallet.
const walletAPIs = {};

async function getWalletAPI(walletName)
{
	if (walletAPIs[walletName] == undefined)
	{
		walletAPIs[walletName] = await window.cardano[walletName].enable();
	}

	return walletAPIs[walletName];
}

// Wallets we know, for a friendly caption. Any other CIP-30 wallet in window.cardano is shown too.
const KNOWN_WALLETS =
{
	eternl: 'Eternl',
	lace: 'Lace',
	vespr: 'VESPR',
	yoroi: 'Yoroi',
	typhoncip30: 'Typhon',
	nufi: 'NuFi',
	gerowallet: 'Gero Wallet',
	begin: 'Begin',
	nami: 'Nami',
	flint: 'Flint'
};

// Old names some wallets also inject; listing them would show the same wallet twice (or a non CIP-30 API).
const SKIP_WALLET_KEYS = ['ccvault', 'typhon'];

function findWallets()
{
	var cardanoData = window.cardano || {};

	return _.filter(_.map(_.keys(cardanoData), function (key)
	{
		var walletData = cardanoData[key];
		// typeof, not _.isFunction - the lodash on this page doesn't count async functions as functions.
		var isCIP30 = (walletData != undefined && typeof walletData == 'object'
							&& typeof walletData.enable == 'function' && typeof walletData.isEnabled == 'function');

		if (!isCIP30 || _.includes(SKIP_WALLET_KEYS, key)) { return undefined }

		return {
			name: key,
			caption: KNOWN_WALLETS[key] || walletData.name || key,
			icon: (_.isString(walletData.icon) && _.startsWith(walletData.icon, 'data:image/') ? walletData.icon : undefined),
			apiVersion: walletData.apiVersion,
			enabled: true
		}
	}));
}

// Wallet extensions add themselves to window.cardano shortly after the page loads, so check a few times.
async function waitForWallets(maxWaitMs)
{
	var started = Date.now();
	var wallets = findWallets();

	while (wallets.length == 0 && (Date.now() - started) < maxWaitMs)
	{
		await sleep(250);
		wallets = findWallets();
	}

	if (wallets.length != 0)
	{
		await sleep(300); // give any slower wallets a moment too
		wallets = findWallets();
	}

	return wallets;
}

// ---------------------------------------------------------------------------------------------
// STEPS
// ---------------------------------------------------------------------------------------------

const steps =
[
	{
		name: 'learn-init',
		code: function ()
		{
			logHeading('dSociety Learn Blockchain · Cardano 2.0.5');
			eos.invoke('learn-init-cardano');
		}
	},
	{
		name: 'learn-init-cardano',
		code: async function ()
		{
			// [1] Look for wallets in window.cardano - each wallet extension adds itself there.
			// https://www.cardanocube.com/collections/wallets for full list.

			logHeading('Browser wallets:');

			var wallets = await waitForWallets(3000);

			// [2] Put in browser data for using later as required.

			eos.set(
			{
				scope: 'learn',
				context: 'cardano',
				value: { data: window.cardano, wallets: wallets }
			});

			eos.set(
			{
				scope: 'learn',
				context: 'wallets',
				value: wallets
			});

			console.log(window.cardano);
			addDetail('window.cardano: ' + (_.keys(window.cardano || {}).join(', ') || '(empty)'));
			logTable(_.map(wallets, function (wallet) { return _.pick(wallet, ['name', 'caption', 'apiVersion']) }));

			detailsInitLength = details.length;

			// [3] Show wallets to user or ask them to install one.

			if (wallets.length == 0)
			{
				showLearnView(
				[
					'<div class="mt-4">',
						'<div class="fw-bold text-secondary" style="font-size:1.1rem;">There are no wallets available to connect to. Please install a Cardano wallet browser extension, then reload this page.</div>',
						'<div class="mt-3"><a class="more" href="https://www.cardanowallets.io" target="_blank" rel="noopener">Cardano Wallets ',
							'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>',
						'</a></div>',
					'</div>'
				].join(''));
			}
			else
			{
				var learnConnectWalletsView = eos.view();

				_.each(wallets, function (wallet)
				{
					learnConnectWalletsView.add(
					[
						'<button type="button" class="entityos-click"',
							' data-name="', _.escape(wallet.name), '"',
							' data-controller="learn-wallet-connect" data-context="wallet" data-scope="learn-wallet-connect"',
							' style="display:flex; align-items:center; gap:10px; width:100%; padding:8px 6px; border:0; background:none; color:inherit; font-weight:600; text-align:left; cursor:pointer;">',
							(wallet.icon != undefined ? '<img src="' + _.escape(wallet.icon) + '" alt="" width="22" height="22" style="border-radius:6px; pointer-events:none;">' : ''),
							_.escape(wallet.caption),
						'</button>'
					]);
				});

				$('#learn-connect').removeClass('disabled').popover(
				{
					content: learnConnectWalletsView.get(),
					html: true,
					placement: 'bottom',
					container: 'body',
					template: '<div class="popover" role="tooltip"><div class="popover-arrow"></div><div class="popover-body"></div></div>',
					offset: [0, 10],
					sanitize: false
				}).on('show.bs.popover', function ()
				{
					$('#learn-view').html('');
				});

				showLearnView(
					'<div class="mt-4" style="font-size:1.1rem;"><div class="fw-bold text-secondary">Please connect to a Cardano wallet to continue.</div></div>');
			}
		}
	},
	{
		name: 'learn-wallet-connect',
		code: async function (param)
		{
			eos.invoke('util-view-popover-hide');

			details.splice(detailsInitLength); // start the details again from here for each connection

			logHeading('Store Wallet Name:');

			// [4] Get wallet name based on user selection.

			var walletName = entityos._util.param.get(param.dataContext, 'name').value;

			// [5] Set the wallet name in the local browser data, so can be used later.

			eos.set({ scope: 'learn', context: 'wallet-name', value: walletName });

			log(walletName);

			var wallets = eos.get({ scope: 'learn', context: 'wallets' });
			var _wallet = _.clone(_.find(wallets, function (wallet) { return wallet.name == walletName })) || { name: walletName, caption: walletName };

			eos.set({ scope: 'learn', context: '_wallet', value: _wallet });

			$('#learn-connect').text(_wallet.caption);

			// [6] Ask the wallet to connect. It shows its own window to approve the connection.

			showLearnView('<div class="mt-4 text-secondary">Waiting for ' + _.escape(_wallet.caption) + ' to approve the connection...</div>');

			try
			{
				delete walletAPIs[walletName]; // connect again each time a wallet is chosen
				await getWalletAPI(walletName);
			}
			catch (error)
			{
				showError('#learn-view', 'Could not connect to ' + _wallet.caption + '.', error);
				return;
			}

			eos.invoke('learn-wallet-assets', param);
		}
	},
	{
		name: 'learn-wallet-assets',
		code: async function (param)
		{
			logHeading('Get & Show Wallet Assets:');

			var _wallet = eos.get({ scope: 'learn', context: '_wallet' });

			try
			{
				// [7] Get a wallet object i.e. with the functions that can use to interact with the wallet (see Dev Tools > Console)

				var wallet = await getWalletAPI(_wallet.name);
				console.log(wallet);
				addDetail('Wallet API (CIP-30) functions: ' + apiFunctionNames(wallet).join(', '));

				// [8] Run the getBalance function
				// It returns data in the Concise Binary Object Representation "CBOR" Hex format.
				// So if you look at it, it won't make sense, which is why we use entityos._util.hex.CBORtoArray to convert it!

				var balanceAsCBORHex = await wallet.getBalance();
				log('CBOR(Hex): ' + balanceAsCBORHex);

				var balance = decodeCBOR(balanceAsCBORHex);

				// [9] The base Cardano currency is a "lovelace". 1,000,000 lovelace = 1 ADA.
				// Named after Ada Lovelace the first programmer (female)

				// If the wallet only has ADA the value is just the lovelace number.
				// If it also has other assets (NFTs, native tokens) it is an array: [lovelace, {policy: {asset name: amount}}]

				var lovelace = (_.isArray(balance) ? balance[0] : balance);
				var otherAssets = (_.isArray(balance) ? balance[1] : undefined);

				log('- which decodes to:');
				log(toNumber(lovelace) + ' Lovelace / ' + formatADA(lovelace) + ' ADA');

				// [10] Go through each of the other assets and decode their policy ids & names.

				var tokens = parseMultiAsset(otherAssets);

				log('Other Digital Assets In The Wallet:');

				if (otherAssets == undefined)
				{
					log('(none)');
				}
				else
				{
					log(otherAssets);
					log('- which decodes to:');
					logTable(tokens);
				}

				_wallet.balance = { lovelace: toNumber(lovelace), tokens: tokens };

				_wallet.assets = _.concat(
				[
					{ name: 'lovelace', amount: toNumber(lovelace) },
					{ name: 'ada', amount: toNumber(lovelace) / 1000000 }
				], tokens);

				eos.set({ scope: 'learn', context: 'assets', value: _wallet.assets });
			}
			catch (error)
			{
				showError('#learn-view', 'Could not get the balance.', error);
				return;
			}

			eos.invoke('learn-wallet-transactions', param);
		}
	},
	{
		name: 'learn-wallet-transactions',
		code: async function (param)
		{
			logHeading('Get & Show Wallet UTxOs (Unspent Transaction Outputs):');

			var _wallet = eos.get({ scope: 'learn', context: '_wallet' });

			try
			{
				var wallet = await getWalletAPI(_wallet.name);

				// [11] getUtxos() returns an array of CBOR hex strings, one per unspent output.
				// A new or empty wallet returns an empty array (some wallets return null) - so check before decoding.

				var utxosAsCBORHex = await wallet.getUtxos();
				log(utxosAsCBORHex);

				var _utxosAsCBORHex = _.filter(_.isArray(utxosAsCBORHex) ? utxosAsCBORHex : [], function (utxoHex)
				{
					return _.isString(utxoHex) && utxoHex != '';
				});

				_wallet._utxosCBORHex = _utxosAsCBORHex;

				// [12] Decode each one - see parseUtxo() above for the structure.

				_wallet.utxos = _.map(_utxosAsCBORHex, parseUtxo);

				log('- which decodes to:');
				logTable(_.map(_wallet.utxos, function (utxo)
				{
					return { tx: utxo.id, index: utxo.index, lovelace: utxo.lovelace, tokens: utxo.tokens.length }
				}));
			}
			catch (error)
			{
				showError('#learn-view', 'Could not get the UTxOs.', error);
				return;
			}

			eos.invoke('learn-wallet-network', param);
		}
	},
	{
		name: 'learn-wallet-network',
		code: async function (param)
		{
			logHeading('Get & Show Wallet Network:');

			var _wallet = eos.get({ scope: 'learn', context: '_wallet' });

			try
			{
				var wallet = await getWalletAPI(_wallet.name);

				// [13] 1 = mainnet, 0 = a test network (Preprod or Preview)

				_wallet.networkID = await wallet.getNetworkId();
				log('NetworkID: ' + _wallet.networkID + ' (' + networkCaption(_wallet.networkID) + ')');
			}
			catch (error)
			{
				showError('#learn-view', 'Could not get the network.', error);
				return;
			}

			eos.invoke('learn-wallet-addresses', param);
		}
	},
	{
		name: 'learn-wallet-addresses',
		code: async function (param)
		{
			logHeading('Get & Show Wallet Addresses:');

			var _wallet = eos.get({ scope: 'learn', context: '_wallet' });

			try
			{
				var wallet = await getWalletAPI(_wallet.name);

				// [14] Addresses come back as hex bytes; addressToBech32() turns them into addr1... / stake1...

				// Used addresses - addresses that have been part of a transaction (empty for a brand new wallet).
				var usedAddresses = await wallet.getUsedAddresses();

				// Reward addresses - also referred to as the stake or account address.
				var rewardAddresses = await wallet.getRewardAddresses();

				// Change address - where the wallet sends any change, a good address to receive to.
				var changeAddress = await wallet.getChangeAddress();

				_wallet.addresses =
				{
					used: _.map(usedAddresses, addressInfo),
					reward: _.map(rewardAddresses, addressInfo),
					change: addressInfo(changeAddress)
				};

				_wallet.stakeAddress = _.get(_.first(_wallet.addresses.reward), 'address');
				_wallet.changeAddress = _wallet.addresses.change.address;

				log('Used Addresses:');
				log(_wallet.addresses.used);
				log('Reward Addresses:');
				log(_wallet.addresses.reward);
				log('Change Address:');
				log(_wallet.addresses.change);
			}
			catch (error)
			{
				showError('#learn-view', 'Could not get the addresses.', error);
				return;
			}

			eos.invoke('learn-wallet-show', param);
		}
	},
	{
		name: 'learn-wallet-show',
		code: function (param)
		{
			var _wallet = eos.get({ scope: 'learn', context: '_wallet' });
			var explorer = explorerURL(_wallet.networkID);

			var labelStyle = 'font-size:11px; letter-spacing:.12em; text-transform:uppercase; color:#b3a8bd; margin:16px 0 4px;';
			var monoStyle = 'font-family:var(--mono, monospace); font-size:13px; line-height:1.6; word-break:break-all;';
			var linkStyle = 'color:inherit; text-decoration:underline; text-decoration-color:rgba(255,255,255,.35);';

			var learnWalletAssetsView = eos.view();

			learnWalletAssetsView.add(
			[
				'<div style="background-color:rgba(0,0,0,0.7); border-radius: 6px; padding:16px;" class="mt-4">',
					'<h4>', _.escape(_wallet.caption), ' · ', _.escape(networkCaption(_wallet.networkID)), '</h4>'
			]);

			// The ADA balance

			learnWalletAssetsView.add(
			[
				'<div style="font-family:var(--mono, monospace); font-size:1.65rem; font-weight:600; color:var(--d2, #ffa868);">',
					_.escape(formatADA(_wallet.balance.lovelace)), ' ADA',
				'</div>'
			]);

			if (_wallet.balance.lovelace == 0 && _wallet.utxos.length == 0)
			{
				learnWalletAssetsView.add(
				[
					'<div style="color:#b3a8bd; font-size:14px;">This wallet has no ADA yet. Send some to the change address below',
						(_wallet.networkID == 0
							? ', or get test ADA from the <a style="' + linkStyle + '" href="https://docs.cardano.org/cardano-testnets/tools/faucet" target="_blank" rel="noopener">Cardano testnet faucet</a>.'
							: '.'),
					'</div>'
				]);
			}

			if (_wallet.stakeAddress != undefined)
			{
				learnWalletAssetsView.add(
				[
					'<div style="', labelStyle, '">Stake (reward) address</div>',
					'<div style="', monoStyle, '">',
						'<a style="', linkStyle, '" href="', explorer, '/stakekey/', encodeURIComponent(_wallet.stakeAddress), '" target="_blank" rel="noopener">',
							_.escape(_wallet.stakeAddress),
						'</a>',
					'</div>'
				]);
			}

			if (_wallet.changeAddress != undefined && _wallet.changeAddress != '')
			{
				learnWalletAssetsView.add(
				[
					'<div style="', labelStyle, '">Change address</div>',
					'<div style="', monoStyle, '">',
						'<a style="', linkStyle, '" href="', explorer, '/address/', encodeURIComponent(_wallet.changeAddress), '" target="_blank" rel="noopener">',
							_.escape(_wallet.changeAddress),
						'</a>',
					'</div>'
				]);
			}

			// Other assets (tokens/NFTs), sorted by name

			var tokens = _.sortBy(_wallet.balance.tokens, 'name');

			if (tokens.length != 0)
			{
				learnWalletAssetsView.add('<div style="' + labelStyle + '">Other assets</div>');

				_.each(tokens, function (token)
				{
					learnWalletAssetsView.add(
					[
						'<div class="mb-2">',
							'<div style="', monoStyle, ' color:#fff;">',
								'<strong>', _.escape(token.name), '</strong> | ', _.escape(token.amount.toLocaleString()),
							'</div>',
							'<div style="', monoStyle, ' font-size:12px; color:#b3a8bd;">',
								'Policy # <a style="', linkStyle, '" href="', explorer, '/tokenPolicy/', encodeURIComponent(token.policy), '" target="_blank" rel="noopener">',
									_.escape(token.policy),
								'</a>',
								' <button type="button" class="ms-2 btn btn-sm entityos-click"',
									' data-controller="learn-wallet-sign-policy"',
									' data-policy="', _.escape(token.policy), '">',
									'Sign',
								'</button>',
							'</div>',
						'</div>'
					]);
				});
			}

			// UTxOs - the "coins" the balance is made of

			if (_wallet.utxos.length != 0)
			{
				learnWalletAssetsView.add('<div style="' + labelStyle + '">UTxOs (' + _wallet.utxos.length + ')</div>');

				_.each(_.take(_wallet.utxos, 10), function (utxo)
				{
					learnWalletAssetsView.add(
					[
						'<div style="', monoStyle, ' font-size:12px;">',
							'<a style="', linkStyle, '" href="', explorer, '/transaction/', encodeURIComponent(utxo.id), '" target="_blank" rel="noopener">',
								_.escape(utxo.id.substr(0, 16)), '...#', _.escape(utxo.index),
							'</a>',
							' · ', _.escape(formatADA(utxo.lovelace)), ' ADA',
							(utxo.tokens.length != 0 ? ' + ' + utxo.tokens.length + ' token' + (utxo.tokens.length == 1 ? '' : 's') : ''),
						'</div>'
					]);
				});

				if (_wallet.utxos.length > 10)
				{
					learnWalletAssetsView.add('<div style="color:#b3a8bd; font-size:12px;">... and ' + (_wallet.utxos.length - 10) + ' more (see the console)</div>');
				}
			}

			learnWalletAssetsView.add('</div>');
			learnWalletAssetsView.add('<div id="learn-wallet-view"></div>');
			learnWalletAssetsView.render('#learn-view');

			// SIGN DATA & SEND

			var learnWalletView = eos.view();

			learnWalletView.add(
			[
				'<div class="card mt-4">',
					'<div class="card-body p-4">',
						'<label class="step d-block" for="learn-wallet-sign-data-text">Sign data · prove you control this wallet</label>',
						'<textarea id="learn-wallet-sign-data-text" class="form-control entityos-text w-100" style="height:120px;"',
							' data-scope="learn-cardano-wallet" data-context="sign-data-text"',
							' placeholder="Type anything to sign, e.g. a message"></textarea>',
						'<button type="button" class="btn btn-sm entityos-click mt-3" data-controller="learn-wallet-sign-data">',
							'Sign Data',
						'</button>',
						'<div id="learn-wallet-sign-data-view"></div>',
					'</div>',
				'</div>'
			]);

			learnWalletView.add(
			[
				'<div class="card mt-4">',
					'<div class="card-body p-4">',
						'<p class="step">Send 2 ADA to yourself · build &amp; sign a transaction</p>',
						'<button type="button" class="btn btn-sm entityos-click" data-controller="learn-wallet-send-ada" data-mode="to-self">',
							'Send ADA',
						'</button>',
						'<div class="text-danger mt-2" style="font-size:14px;">It only asks the wallet to sign the transaction and does not submit it, so no assets are moved.</div>',
						'<div id="learn-wallet-send-data-view"></div>',
					'</div>',
				'</div>'
			]);

			learnWalletView.render('#learn-wallet-view');
		}
	},
	{
		name: 'learn-wallet-sign-policy',
		code: function (param)
		{
			var policy = _.get(param.dataContext, 'policy');
			$('#learn-wallet-sign-data-text').val(policy);
			eos.invoke('learn-wallet-sign-data',
			{
				dataToSign: policy
			});
		}
	},
	{
		name: 'learn-wallet-sign-data',
		code: async function (param)
		{
			// https://cips.cardano.org/cip/CIP-30#apisigndataaddr-address-payload-bytes-promisedatasignature
			// Verify it: https://www.npmjs.com/package/@cardano-foundation/cardano-verify-datasignature
			// Example: https://github.com/ibcom-lab/entityos-learn-blockchain

			var view = '#learn-wallet-sign-data-view';
			var _wallet = eos.get({ scope: 'learn', context: '_wallet' });
			var dataToSign = _.get(param, 'dataToSign');

			if (dataToSign == undefined)
			{
				dataToSign = $('#learn-wallet-sign-data-text').val();
			}

			if (_.isEmpty(dataToSign))
			{
				$(view).html('<div class="mt-2 text-secondary">Type something to sign first.</div>');
				return;
			}

			logHeading('Sign Data:');
			log('Data to Sign: ' + dataToSign);

			try
			{
				var wallet = await getWalletAPI(_wallet.name);

				// [15] Sign with the stake (reward) address key, or the change address if there isn't one.

				var signingAddress = _.first(await wallet.getRewardAddresses()) || await wallet.getChangeAddress();
				log('Signing address: ' + signingAddress + ' (' + addressToBech32(signingAddress) + ')');

				// The data to sign is passed as hex (of its UTF-8 bytes).

				var dataToSignAsHex = entityos._util.hex.to(dataToSign);
				log('Data To Sign (Hex): ' + dataToSignAsHex);

				var signedData = await wallet.signData(signingAddress, dataToSignAsHex);

				signedData.address = _wallet.changeAddress;
				signedData.stakeAddress = _wallet.stakeAddress;
				signedData.data = dataToSign;
				signedData.dataAsHex = dataToSignAsHex;

				log('Signed Data with Associated Key:');
				log(signedData);
				log('Repo with example NodeJS code to verify the sign data:');
				log('https://github.com/ibcom-lab/entityos-learn-blockchain/blob/main/learn-verify-signed-data.js');

				eos.set(
				{
					scope: 'learn-cardano-wallet',
					context: 'signed-data',
					value: signedData
				});

				$(view).html('<pre class="console">' + _.escape(JSON.stringify(signedData, null, 2)) + '</pre>');
			}
			catch (error)
			{
				showError(view, 'The data was not signed.', error);
			}
		}
	},
	{
		name: 'learn-wallet-send-ada',
		code: async function (param)
		{
			// A Cardano transaction spends UTxOs (inputs) and creates new ones (outputs).
			// inputs = outputs + fee - nothing is created or lost.
			// https://developers.cardano.org/docs/get-started/cardano-serialization-lib/create-react-app#transactions

			logHeading('Build & Sign a Transaction (sending ADA to yourself):');

			var view = '#learn-wallet-send-data-view';
			var _wallet = eos.get({ scope: 'learn', context: '_wallet' });

			try
			{
				var wallet = await getWalletAPI(_wallet.name);
				var protocolParams = eos.invoke('learn-util-protocol-parameters');
				log('Protocol parameters:', protocolParams);

				// [16] Get the current UTxOs - they may have changed since we connected.

				var utxos = _.map(_.filter((await wallet.getUtxos()) || [], function (utxoHex)
				{
					return _.isString(utxoHex) && utxoHex != '';
				}), parseUtxo);

				// [17] Pick one input: the smallest UTxO that holds only ADA and has enough for
				// the amount + a change output + the fee.
				// (A UTxO that also holds tokens would need those tokens sent on too.)

				const sendAmount = 2000000;   // 2 ADA in lovelace
				const minChange = 1000000;    // about the smallest output allowed (see minOutputLovelace below)
				const maxFee = 300000;        // a simple transaction costs about 0.17 ADA

				var input = _.find(_.sortBy(_.filter(utxos, function (utxo) { return utxo.tokens.length == 0 }), 'lovelace'), function (utxo)
				{
					return utxo.lovelace >= (sendAmount + minChange + maxFee);
				});

				if (input == undefined)
				{
					log('No UTxO with only ADA of at least ' + formatADA(sendAmount + minChange + maxFee) + ' ADA.');
					$(view).html('<div class="mt-2 text-secondary">You need a UTxO with only ADA in it of at least ' +
						formatADA(sendAmount + minChange + maxFee) + ' ADA to try this.</div>');
					return;
				}

				log('Input:');
				log(input);

				// [18] Send to yourself - your own change address (hex bytes from getChangeAddress).

				var toAddressHex = _wallet.addresses.change.hex;

				// [19] Build the transaction body (a CBOR map):
				// 0 = inputs [[tx id, index]], 1 = outputs [[address, lovelace]], 2 = fee
				// The fee depends on the size of the transaction, and the size depends on the fee,
				// so build it a few times until the fee stops changing.

				function buildTransaction(fee)
				{
					var change = input.lovelace - sendAmount - fee;

					var outputs =
					[
						{ address: toAddressHex, lovelace: sendAmount },  // the amount we are "sending"
						{ address: toAddressHex, lovelace: change }       // the change, back to us
					];

					var bodyHex = cbor.map(
					[
						[cbor.uint(0), cbor.array([cbor.array([cbor.bytes(input.id), cbor.uint(input.index)])])],
						[cbor.uint(1), cbor.array(_.map(outputs, function (output) { return cbor.array([cbor.bytes(output.address), cbor.uint(output.lovelace)]) }))],
						[cbor.uint(2), cbor.uint(fee)]
					]);

					// A transaction = [body, witnesses (signatures - empty until signed), is valid, metadata]
					var txHex = cbor.array([bodyHex, cbor.map([]), cbor.true, cbor.null]);

					return { fee: fee, change: change, outputs: outputs, bodyHex: bodyHex, txHex: txHex };
				}

				// One signature adds about 103 bytes (a key, a signature and some CBOR), so allow 110.
				const signatureBytes = 110;

				var fee = 0;
				var tx = buildTransaction(fee);

				for (var i = 0; i < 5; i++)
				{
					var size = (tx.txHex.length / 2) + signatureBytes;
					var minFee = (protocolParams.minFeeA * size) + protocolParams.minFeeB;  // fee = a × size + b

					if (minFee <= tx.fee) { break }
					tx = buildTransaction(minFee);
				}

				// Each output must hold a minimum amount of ADA, based on its size.
				function minOutputLovelace(output)
				{
					var outputHex = cbor.array([cbor.bytes(output.address), cbor.uint(output.lovelace)]);
					return (160 + (outputHex.length / 2)) * protocolParams.coinsPerUtxoByte;
				}

				if (tx.change < minOutputLovelace(tx.outputs[1]))
				{
					$(view).html('<div class="mt-2 text-secondary">The change would be below the minimum allowed in an output.</div>');
					return;
				}

				// The transaction id is the blake2b-256 hash of the body.
				var txId = (typeof window.blake2bHex == 'function' ? blake2bHex(hexToBytes(tx.bodyHex), null, 32) : undefined);

				log('Unsigned Transaction (CBOR Hex):');
				log(tx.txHex);
				log('- which decodes to:');
				log(decodeCBOR(tx.txHex));
				log('Fee: ' + tx.fee + ' lovelace, Change: ' + tx.change + ' lovelace, Tx id: ' + txId);

				// [20] Ask the wallet to sign. It shows the transaction and asks you to approve it.
				// It returns the witnesses (signatures), not the whole transaction.

				var witnessSetHex = await wallet.signTx(tx.txHex, true);
				log('Witness Set (CBOR Hex):');
				log(witnessSetHex);

				// [21] Put the signatures into the transaction - this is what would be submitted.

				var signedTxHex = cbor.array([tx.bodyHex, witnessSetHex, cbor.true, cbor.null]);
				log('Signed Transaction (CBOR Hex):');
				log(signedTxHex);

				// [22] Not done here on purpose, so nothing moves:
				// const txHash = await wallet.submitTx(signedTxHex);

				$(view).html(
				[
					'<div class="fw-bold mt-3">Signed transaction, ready to submit (not submitted)</div>',
					'<div class="text-secondary" style="font-size:14px;">',
						'2 ADA to yourself, fee ', _.escape(formatADA(tx.fee)), ' ADA, change ', _.escape(formatADA(tx.change)), ' ADA',
						(txId != undefined ? '<br>Transaction id ' + _.escape(txId) : ''),
					'</div>',
					'<pre class="console">', _.escape(signedTxHex), '</pre>'
				].join(''));
			}
			catch (error)
			{
				showError(view, 'The transaction was not signed.', error);
			}
		}
	},
	{
		name: 'learn-util-protocol-parameters',
		todo: 'Make dynamic using https://onchain.api.slfdrvn.io [https://selfdriven.tech/apps/#apis]',
		code: function (param)
		{
			// Only the protocol parameters a simple ADA-only transaction needs.
			// Same on mainnet & preprod at the time of writing - they can be changed by on-chain governance.
			// minFeeA (lovelace per byte) & minFeeB (lovelace per transaction): fee = minFeeA × size + minFeeB
			// coinsPerUtxoByte: sets the minimum ADA each output must hold.

			return {
				minFeeA: 44,
				minFeeB: 155381,
				coinsPerUtxoByte: 4310
			};
		}
	}
];

// entityOS only runs a controller if lodash's _.isFunction says it is a function, and the lodash on this page (4.13)
// says no to an async function ("There is no controller named ..."). So each step is wrapped in a plain function.
_.each(steps, function (step)
{
	var stepCode = step.code;
	step.code = function (param) { return stepCode(param) };
});

eos.add(steps);

// Check out https://cardano.build for lot's of Dev Resources, Tools etc!

// USING AS DATA STORE
// - Generate UUID using browser
// - Sign UUID using browser SignData to create Encryption Key
// - Save and Search for encrypted data in local storage using signedUUID as key

$(function ()
{
	entityos._util.factory.core();
	eos.invoke('learn-init');
});
