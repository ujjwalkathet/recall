import {Catalog} from "./Catalog"
import React, {useEffect, useState} from 'react'
import {createClient} from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL || ''
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || ''
export const db = /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url) && key.startsWith('sb_publishable_')
  ? createClient(url,key,{auth:{detectSessionInUrl:false}}) : null

export function SignOut(){
  const [error,setError]=useState(false)
  return <button onClick={async()=>{
    const {error}=await db!.auth.signOut({scope:'local'})
    setError(!!error)
  }}>{error?'Retry sign out':'Sign out'}</button>
}

export function Gate({app:App}:any){
  const [user,setUser]=useState<string|null>()
  const [message,setMessage]=useState('')
  const [pending,setPending]=useState(false)
  useEffect(()=>{
    if(!db) return
    const {data}=db.auth.onAuthStateChange((_,session)=>setUser(session?.user.id ?? null))
    return ()=>data.subscription.unsubscribe()
  },[])
  if(!db) return <main><section><h1>Connect Recall</h1>
    Add your Supabase URL and publishable key as described in README.md, then restart or redeploy.</section></main>
  if(user===undefined) return <main>Loading Recall…</main>
  if(user) return <App key={user} user={user}/>
  return <>
    <Catalog client={db}/>
    <dialog id="login" aria-label="Owner sign in">
    <button type="button" style={{float:"right"}} onClick={e=>e.currentTarget.closest("dialog")?.close()}>Close</button>
    <h2>Owner sign in</h2>
    <form onSubmit={async e=>{
      e.preventDefault()
      const f=new FormData(e.currentTarget)
      setPending(true); setMessage('')
      try{
        const {error}=await db.auth.signInWithPassword({email:String(f.get('email')).trim(),password:String(f.get('password'))})
        if(error) setMessage('Sign-in failed. Check your email and password.')
      }catch{setMessage('Could not connect. Please try again.')}
      finally{setPending(false)}
    }}>
      <label>Email<input name="email" type="email" autoComplete="username" required/></label>
      <label>Password<input name="password" type="password" autoComplete="current-password" required/></label>
      {message && <p role="alert">{message}</p>}
      <button className="primary" disabled={pending}>{pending?'Signing in…':'Sign in'}</button>
    </form>
  </dialog></>
}
