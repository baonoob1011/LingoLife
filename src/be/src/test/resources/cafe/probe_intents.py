import json,urllib.request,pathlib
prompt=pathlib.Path("src/be/src/main/resources/npc-intent.txt").read_text(encoding="utf8")
cases=[("Hi I want to menu.","SHOW_MENU"),("Show me the menu","SHOW_MENU"),("Don't show me the menu","NONE"),("No menu please","NONE"),("Can I get a Latte?","SUGGEST_ORDER"),("One small Latte","SUGGEST_ORDER"),("Don't give me a Latte","NONE"),("How much is a Latte?","NOD"),("I want to know the price of a Latte","NOD"),("I have a milk allergy. Is Latte safe?","ALLERGEN_SAFETY"),("Do you offer refunds?","POLICY_BOUNDARY"),("Hi","GREETING"),("What do you have?","SHOW_MENU"),("Do you have Latte?","NOD"),("Can I get a Cappuccino instead?","SUGGEST_ORDER"),("Who won the match?","UNKNOWN_QUESTION")]
cats=['CATALOG_QUERY','GREETING','POLICY_BOUNDARY','UNKNOWN_QUESTION','ALLERGEN_SAFETY']
products=['Latte','Cappuccino','Espresso']
schema=dict(type='object',required=['category','product','action'],properties={k:dict(type='string',enum=v) for k,v in dict(category=cats,product=['']+products,action=['NONE','NOD','SHAKE','SHOW_MENU','SUGGEST_ORDER']).items()})
for variant in [prompt]:
 bad=[]
 for q,e in cases:
  data=dict(model='qwen3:1.7b',stream=False,think=False,format=schema,options=dict(num_gpu=99,num_ctx=768,num_thread=4,num_predict=48,temperature=0),messages=[dict(role='system',content=variant),dict(role='user',content=json.dumps(dict(categories=cats,products=products,role='BARISTA',question=q,previous='')))])
  out=json.loads(json.load(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:11434/api/chat',json.dumps(data).encode(),{'Content-Type':'application/json'}),timeout=25))['message']['content'])
  if e not in [out['category'],out['action']] or (e in cats and out['action'] in ['SHOW_MENU','SUGGEST_ORDER']):bad.append((q,out['category'],out['action']))
 print(len(cases)-len(bad),bad,flush=True)
