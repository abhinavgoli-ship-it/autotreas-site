const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
function menu(open){$('#menu').setAttribute('aria-expanded',open);$('nav').classList.toggle('open',open)}
document.addEventListener('click',e=>menu(e.target.closest('#menu')&&!$('nav').classList.contains('open')))
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)})
const examples=[
 ['Invoice INV-1042',[['Invoice amount','$84,500.00'],['Payment received','$84,475.00'],['Unmatched amount','$25.00']],'The payment is $25 short. Check whether the bank deducted a fee before contacting the customer.'],
 ['Week 6 Cash Forecast',[['Projected balance','$4,250,000'],['Required minimum','$5,000,000'],['Shortfall','$750,000']],'A transfer of $750,000 from the parent account would restore the minimum balance in week six.'],
 ['Hedge Effectiveness',[['Loss on hedged item','−$100,000'],['Gain on hedge','+$98,000'],['Offset ratio','98%']],'The hedge offset all but $2,000 of the loss. Check both valuations before approving the entry.']
]
function review(i){
 const [title,rows,note]=examples[i]
 $('.paper h3').textContent=title
 $('.rows').innerHTML=rows.map(([k,v])=>'<div>'+k+'<b>'+v+'</b></div>').join('')
 $('.finding').textContent=note
 if(!reduced)$('.paper').animate([{opacity:.35,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:330,easing:'ease-out'})
}
const workflows=all('#workflows details')
workflows.forEach((item,i)=>{
 item.querySelector('summary').addEventListener('click',()=>{
  // Let the native disclosure toggle itself, including on Enter and Space.
  if(item.open)return
  for(const other of workflows)if(other!==item)other.open=false
  review(i)
 })
})
review(0)

const dialog=$('dialog')
const topic=$('#topic')
function prepareDraft(){
 const request=topic.selectedIndex===0?'Could we schedule a demo of AutoTreas?':'Could we schedule a demo of '+topic.value.toLowerCase()+' in AutoTreas?'
 const body='Hello AutoTreas team,\n\n'+request+' Please let me know what times are available.\n'
 $('#draft').href='mailto:information@autotreas.com?subject='+encodeURIComponent('AutoTreas demo request — '+topic.value)+'&body='+encodeURIComponent(body)
}
topic.onchange=prepareDraft
all('.demo').forEach(b=>b.onclick=()=>{prepareDraft();dialog.showModal()})
$('#close').onclick=()=>dialog.close()
