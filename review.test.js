import test from 'node:test'
import assert from 'node:assert/strict'
import {normalize,queue,review,card} from './src/review.js'
test('A saved rating preserves answers, card IDs and history',()=>{
 const today='2026-12-27'
 const c={...card('Question',today),answer:'Answer'}
 const deck=normalize({version:4,subjects:[['Example','2027-03-01']],topics:[
   {s:0,id:1,name:'Test',questions:[c.text],cards:[c],history:[],studied:today}
 ]})
 const next=review(deck,queue(deck,today)[0],2,today)
 const saved=normalize(JSON.parse(JSON.stringify(next))).topics[0].cards[0]
 assert.equal(saved.history.length,1)
 assert.equal(saved.id,c.id)
 assert.equal(saved.answer,c.answer)
 assert.ok(saved.due>today)
 assert.throws(()=>normalize({}))
})
