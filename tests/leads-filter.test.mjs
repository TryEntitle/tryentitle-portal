import {test} from 'node:test'
import assert from 'node:assert/strict'
import {filterLeads,leadMetrics} from '../lib/leads-filter.mjs'
const rows=[{company:'Acme',stage:'Discovery',value:100},{company:'Beta',stage:'Won',value:200},{company:'Gamma',stage:'Lost',value:300}]
test('filters and search',()=>{assert.deepEqual(filterLeads(rows,'Open'),[rows[0]]);assert.deepEqual(filterLeads(rows,'Won'),[rows[1]]);assert.deepEqual(filterLeads(rows,'Lost'),[rows[2]]);assert.equal(filterLeads(rows,'All').length,3);assert.deepEqual(filterLeads(rows,'All',' BETA '),[rows[1]])})
test('metrics and empty state',()=>{assert.deepEqual(leadMetrics(rows),{open:1,won:1,lost:1,pipeline:100});assert.deepEqual(leadMetrics([]),{open:0,won:0,lost:0,pipeline:0})})
