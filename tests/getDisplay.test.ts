import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { RequestDetails } from '../client/components/RequestDetails';
import { RequestSidebar } from '../client/components/RequestSidebar';
import type { CapturedRequest } from '../shared/types';

const request: CapturedRequest = {
    id: 'incoming-get-request',
    timestamp: '2026-10-23T12:00:00.000Z',
    method: 'GET',
    url: '/webhook?key=one&key=two',
    headers: { 'x-sender': 'external-application' },
    query: [
        ['key', 'one'],
        ['key', 'two'],
    ],
    rawBody: '',
    bodyBase64: '',
    jsonValid: false,
    contentType: '',
    size: 0,
    remoteIp: '127.0.0.1',
};

void test('GET requests with empty bodies render in history and expose metadata in the detail panel', () => {
    const listMarkup = renderToStaticMarkup(
        createElement(RequestSidebar, {
            snapshot: { requests: [request], total: 1, capacity: 500 },
            visibleRequests: [request],
            selectedId: request.id,
            filter: '',
            onFilter: () => undefined,
            onSelect: () => undefined,
        }),
    );
    const detailMarkup = renderToStaticMarkup(
        createElement(RequestDetails, {
            selected: request,
            receiver: 'http://127.0.0.1:17381/webhook',
            copy: () => Promise.resolve(),
        }),
    );

    assert.match(listMarkup, />GET</);
    assert.match(listMarkup, /\/webhook\?key=one&amp;key=two/);
    assert.doesNotMatch(listMarkup, /Ready when you are/);
    assert.match(detailMarkup, />GET</);
    assert.match(detailMarkup, /127\.0\.0\.1/);
    assert.match(detailMarkup, /Headers/);
    assert.match(detailMarkup, /Query/);
    assert.match(detailMarkup, /This request has no body/);
});

void test('sidebar averages retained capture gaps and keeps row hues stable across history updates', () => {
    const second = { ...request, id: 'second', timestamp: '2026-10-23T12:00:01.000Z' };
    const third = { ...request, id: 'third', timestamp: '2026-10-23T12:00:06.000Z' };

    function renderSidebar(
        requests: CapturedRequest[],
        total: number,
        visibleRequests = requests,
    ): string {
        return renderToStaticMarkup(
            createElement(RequestSidebar, {
                snapshot: { requests, total, capacity: 3 },
                visibleRequests,
                filter: visibleRequests.length === requests.length ? '' : 'filter',
                onFilter: () => undefined,
                onSelect: () => undefined,
            }),
        );
    }

    const before = renderSidebar([second, request], 2);
    const after = renderSidebar([third, second, request], 3);
    const filtered = renderSidebar([third, second, request], 3, [second]);
    const secondHue = /--request-hue:[\d.]+/.exec(before)?.[0];
    const newHues = after.match(/--request-hue:[\d.]+/g);

    assert.match(before, /Avg\. interval 1\.00 s/);
    assert.match(after, /Avg\. interval 3\.00 s/);
    assert.match(filtered, /Avg\. interval 3\.00 s/);
    assert.match(renderSidebar([], 0), /Avg\. interval —/);
    assert.match(renderSidebar([third], 1), /Avg\. interval —/);
    assert.ok(secondHue);
    assert.equal(new Set(newHues).size, 3);
    assert.equal(newHues?.[1], secondHue);
    assert.deepEqual(filtered.match(/--request-hue:[\d.]+/g), [secondHue]);
});
