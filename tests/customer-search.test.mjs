import {test} from 'node:test'
import assert from 'node:assert/strict'
import {searchCustomers} from '../lib/customer-search.mjs'
const rows=[{company:'Acme',email:'a@example.com'},{company:null,email:'b@example.com'}]
test('customer search handles company, email, whitespace and nulls',()=>{assert.deepEqual(searchCustomers(rows,' ACME '),[rows[0]]);assert.deepEqual(searchCustomers(rows,'B@EXAMPLE'),[rows[1]]);assert.deepEqual(searchCustomers(rows,''),rows);assert.deepEqual(searchCustomers(rows,'missing'),[]);assert.deepEqual(searchCustomers([],'x'),[])})
